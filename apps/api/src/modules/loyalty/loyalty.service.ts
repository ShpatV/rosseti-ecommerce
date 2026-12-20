import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { NotFoundError } from '../../lib/errors.js';
import type { JobPublisher } from '../../jobs/queue.js';
import { JOBS } from '../../jobs/queue.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { EmailCustomizations } from '../email-templates/email-templates.service.js';
import { rewardMessage } from '../notifications/templates.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { LoyaltyRepository } from './loyalty.repository.js';
import {
  generateRewardCode,
  type CreateRewardInput,
  type ListLoyaltyQuery,
} from './loyalty.schemas.js';

const DAY_MS = 86_400_000;

const isUniqueViolation = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';

/** Tells the admin who to thank, and makes personal one-use codes for them. */
export class LoyaltyService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: LoyaltyRepository,
    private readonly settings: SettingsService,
    private readonly audit: AuditRepository,
    private readonly jobs: JobPublisher,
    private readonly emails?: EmailCustomizations,
  ) {}

  private asStaff<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      return fn(tx);
    });
  }

  async list(actor: StaffActor, q: ListLoyaltyQuery) {
    const { loyaltyMinOrders } = await this.settings.get();
    return this.asStaff(actor, async (tx) => {
      const r = await this.repo.list(
        tx,
        loyaltyMinOrders,
        q.filter === 'suggested',
        q.page,
        q.pageSize,
      );
      return {
        ...r,
        minOrders: loyaltyMinOrders,
        page: q.page,
        totalPages: Math.max(1, Math.ceil(r.total / q.pageSize)),
      };
    });
  }

  async createReward(actor: StaffActor, input: CreateRewardInput) {
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.tryCreate(actor, input);
      } catch (err) {
        // A random-code collision is astronomically rare; just draw again.
        if (!isUniqueViolation(err) || attempt >= 2) throw err;
      }
    }
  }

  private async tryCreate(actor: StaffActor, input: CreateRewardInput) {
    const custom = {
      en: await this.emails?.resolve('LOYALTY_REWARD', 'en'),
      sq: await this.emails?.resolve('LOYALTY_REWARD', 'sq'),
    };
    return this.asStaff(actor, async (tx) => {
      const last = await this.repo.latestOrder(tx, input.phoneKey);
      if (!last) throw new NotFoundError('No orders for this phone number');
      const email = last.customerEmail ?? last.customer?.email ?? null;
      const emailTo = input.sendEmail ? email : null;
      const locale = last.locale === 'sq' ? 'sq' : 'en';
      const promotion = await this.repo.createReward(tx, {
        code: generateRewardCode(),
        description: `Loyalty reward: ${last.customerName}`,
        type: input.type,
        value: input.value,
        maxRedemptions: 1,
        endsAt: new Date(Date.now() + input.validDays * DAY_MS),
        phoneKey: input.phoneKey,
        locale,
        emailTo,
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'loyalty.reward',
        entity: 'Promotion',
        entityId: promotion.id,
        data: { code: promotion.code, type: input.type, value: input.value, emailed: !!emailTo },
      });
      // Outbox: the email job commits with the code, or not at all.
      if (emailTo) await this.jobs.publish(tx, JOBS.loyaltyReward, { promotionId: promotion.id });
      return {
        ...promotion,
        customerName: last.customerName,
        email,
        emailQueued: !!emailTo,
        message: rewardMessage(
          {
            code: promotion.code,
            type: input.type,
            value: input.value,
            endsAt: promotion.endsAt,
            customerName: last.customerName,
            locale,
          },
          custom[locale]?.texts,
          custom[locale]?.shop,
        ),
      };
    });
  }
}
