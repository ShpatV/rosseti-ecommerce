import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import {
  BadRequestError,
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../lib/errors.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { PaymentsRepository } from './payments.repository.js';
import {
  PAYMENT_TRANSITIONS,
  type PaymentStatus,
  type ProviderEvent,
  type RecordPaymentInput,
} from './payments.schemas.js';

const isUniqueViolation = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';

/**
 * Payment status of orders, kept apart from delivery progress. Staff record
 * what happened at the door; an online provider (later) feeds the same states
 * through applyProviderEvent. Every change is a conditional update plus a
 * history row, so two people (or a person and a webhook) cannot overwrite each other.
 */
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaClient,
    readonly repo: PaymentsRepository,
    private readonly audit: AuditRepository,
  ) {}

  /** Records a payment change inside the caller's staff transaction. */
  async recordIn(
    tx: TransactionClient,
    actor: StaffActor,
    orderId: string,
    input: RecordPaymentInput,
  ) {
    if (input.status === 'REFUNDED' && actor.role !== 'ADMIN') {
      throw new ForbiddenError('Only admins can record refunds.');
    }
    const order = await this.repo.order(tx, orderId);
    if (!order) throw new NotFoundError('Order not found');
    const from = order.paymentStatus as PaymentStatus;
    if (!PAYMENT_TRANSITIONS[from].includes(input.status)) {
      throw new InvalidTransitionError(
        `A payment that is ${from.toLowerCase()} cannot become ${input.status.toLowerCase()}`,
      );
    }
    const amountCents = input.amountCents ?? order.totalCents;
    if (amountCents > order.totalCents) {
      throw new BadRequestError('The amount is more than the order total.');
    }
    if (!(await this.repo.move(tx, orderId, from, input.status))) {
      throw new InvalidTransitionError('This payment was just changed by someone else. Reload it.');
    }
    await this.repo.addAttempt(tx, {
      orderId,
      status: input.status,
      method: order.paymentMethod,
      amountCents,
      reason: input.reason ?? null,
      reference: input.reference ?? null,
      actorId: actor.id,
    });
    await this.audit.record(tx, {
      actorId: actor.id,
      action: 'payment.record',
      entity: 'Order',
      entityId: orderId,
      data: {
        from,
        to: input.status,
        amountCents,
        ...(input.reason ? { reason: input.reason } : {}),
      },
    });
  }

  /** Closes an unpaid payment when its order is cancelled (no history row: no money moved). */
  async cancelIn(tx: TransactionClient, orderId: string) {
    const order = await this.repo.order(tx, orderId);
    const from = order?.paymentStatus as PaymentStatus | undefined;
    if (from && PAYMENT_TRANSITIONS[from].includes('CANCELLED')) {
      await this.repo.move(tx, orderId, from, 'CANCELLED');
    }
  }

  /**
   * Applies a verified provider webhook. Idempotent per (provider, eventId);
   * events that would move a payment backwards (late or out of order) are ignored.
   */
  async applyProviderEvent(e: ProviderEvent): Promise<'applied' | 'duplicate' | 'ignored'> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await setRlsContext(tx, { role: 'system' });
        if (await this.repo.seenEvent(tx, e.provider, e.eventId)) return 'duplicate';
        const order = await this.repo.order(tx, e.orderId);
        if (!order) return 'ignored';
        const from = order.paymentStatus as PaymentStatus;
        if (!PAYMENT_TRANSITIONS[from].includes(e.status) || e.amountCents > order.totalCents) {
          return 'ignored';
        }
        if (!(await this.repo.move(tx, e.orderId, from, e.status))) return 'ignored';
        await this.repo.addAttempt(tx, {
          orderId: e.orderId,
          status: e.status,
          method: 'CARD_ONLINE',
          amountCents: e.amountCents,
          reason: e.reason ?? null,
          reference: e.reference ?? null,
          provider: e.provider,
          eventId: e.eventId,
        });
        return 'applied';
      });
    } catch (err) {
      if (isUniqueViolation(err)) return 'duplicate'; // the same event raced itself
      throw err;
    }
  }
}
