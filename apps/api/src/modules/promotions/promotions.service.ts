import { claimVersion } from '../../db/versioned.js';
import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { PromotionInvalidError } from '../../lib/errors.js';
import { phoneKey } from '../loyalty/loyalty.schemas.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { PromotionsRepository } from './promotions.repository.js';
import {
  discountFor,
  normalizeCode,
  type CreatePromotionInput,
  type PromotionErrorReason,
  type PromotionType,
  type UpdatePromotionInput,
} from './promotions.schemas.js';

export interface AppliedPromotion {
  id: string;
  code: string;
  description: string | null;
  type: PromotionType;
  value: number;
  discountCents: number;
}

export type Evaluation =
  { ok: true; promotion: AppliedPromotion } | { ok: false; reason: PromotionErrorReason };

/** Discount-code rules shared by the bag quote, checkout and the admin. */
export class PromotionsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: PromotionsRepository,
    private readonly audit: AuditRepository,
  ) {}

  /** Read-only check of a code against a subtotal. */
  async evaluate(
    code: string,
    subtotalCents: number,
    opts: { db?: PrismaClient | TransactionClient; now?: Date; phone?: string } = {},
  ): Promise<Evaluation> {
    const { db = this.prisma, now = new Date(), phone } = opts;
    const p = await this.repo.findByCode(db, normalizeCode(code));
    if (!p || !p.active) return { ok: false, reason: 'NOT_FOUND' };
    // Personal codes: checked whenever a phone is known (always at checkout).
    if (p.phoneKey && phone !== undefined && phoneKey(phone) !== p.phoneKey) {
      return { ok: false, reason: 'NOT_ELIGIBLE' };
    }
    if (p.startsAt && p.startsAt > now) return { ok: false, reason: 'NOT_STARTED' };
    if (p.endsAt && p.endsAt <= now) return { ok: false, reason: 'EXPIRED' };
    if (p.maxRedemptions !== null && p.redemptionCount >= p.maxRedemptions) {
      return { ok: false, reason: 'USED_UP' };
    }
    if (subtotalCents < p.minSubtotalCents) return { ok: false, reason: 'MIN_SUBTOTAL' };
    return {
      ok: true,
      promotion: {
        id: p.id,
        code: p.code,
        description: p.description,
        type: p.type,
        value: p.value,
        discountCents: discountFor(p, subtotalCents),
      },
    };
  }

  /** Validates and counts one use inside the checkout transaction, or throws. */
  async redeem(tx: TransactionClient, code: string, subtotalCents: number, phone: string) {
    const result = await this.evaluate(code, subtotalCents, { db: tx, phone });
    if (!result.ok) throw new PromotionInvalidError(result.reason);
    // The check above can race; the conditional update is the real gate.
    if (!(await this.repo.redeem(tx, result.promotion.id))) {
      throw new PromotionInvalidError('USED_UP');
    }
    return result.promotion;
  }

  release(tx: TransactionClient, id: string) {
    return this.repo.release(tx, id);
  }

  list() {
    return this.repo.list();
  }

  create(actor: { id: string }, input: CreatePromotionInput) {
    return this.prisma.$transaction(async (tx) => {
      const p = await this.repo.create(tx, input);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'promotion.create',
        entity: 'Promotion',
        entityId: p.id,
        data: { code: p.code, type: p.type, value: p.value },
      });
      return p;
    });
  }

  update(actor: { id: string }, id: string, input: UpdatePromotionInput) {
    const { version, ...changes } = input;
    return this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, 'promotion', id, version);
      const p = await this.repo.update(tx, id, changes);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'promotion.update',
        entity: 'Promotion',
        entityId: id,
        data: JSON.parse(JSON.stringify(changes)),
      });
      return p;
    });
  }
}
