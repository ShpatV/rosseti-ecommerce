import type { TransactionClient } from '../../db/client.js';
import {
  STUCK_AFTER_MINUTES,
  type PaymentMethodName,
  type PaymentStatus,
} from './payments.schemas.js';

/** Payment data. Callers set the RLS context on `tx` (staff or system). */
export class PaymentsRepository {
  order(tx: TransactionClient, id: string) {
    return tx.order.findUnique({
      where: { id },
      select: { id: true, totalCents: true, paymentMethod: true, paymentStatus: true },
    });
  }

  /** Conditional update: false if someone changed the payment meanwhile. */
  async move(tx: TransactionClient, id: string, from: PaymentStatus, to: PaymentStatus) {
    const { count } = await tx.order.updateMany({
      where: { id, paymentStatus: from },
      data: {
        paymentStatus: to,
        ...(to === 'PAID' ? { paidAt: new Date() } : {}),
      },
    });
    return count === 1;
  }

  addAttempt(
    tx: TransactionClient,
    data: {
      orderId: string;
      status: PaymentStatus;
      method: PaymentMethodName;
      amountCents: number;
      reason?: string | null;
      reference?: string | null;
      provider?: string;
      eventId?: string;
      actorId?: string | null;
    },
  ) {
    return tx.paymentAttempt.create({ data, select: { id: true } });
  }

  seenEvent(tx: TransactionClient, provider: string, eventId: string) {
    return tx.paymentAttempt.findUnique({
      where: { provider_eventId: { provider, eventId } },
      select: { id: true },
    });
  }

  /** History, oldest first, with the staff email of whoever recorded each line. */
  async history(tx: TransactionClient, orderId: string) {
    const rows = await tx.paymentAttempt.findMany({
      where: { orderId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        status: true,
        method: true,
        amountCents: true,
        reason: true,
        reference: true,
        provider: true,
        actorId: true,
        createdAt: true,
      },
    });
    const ids = [...new Set(rows.map((r) => r.actorId).filter((x): x is string => !!x))];
    const staff = ids.length
      ? await tx.staffUser.findMany({
          where: { id: { in: ids } },
          select: { id: true, email: true },
        })
      : [];
    const email = new Map(staff.map((s) => [s.id, s.email]));
    return rows.map(({ actorId, ...r }) => ({
      ...r,
      actor: actorId ? (email.get(actorId) ?? null) : null,
    }));
  }

  async counts(tx: TransactionClient) {
    const rows = await tx.order.groupBy({ by: ['paymentStatus'], _count: { _all: true } });
    return rows;
  }

  /** Failed payments, and card payments in progress for too long. */
  async problems(tx: TransactionClient) {
    const [row] = await tx.$queryRaw<{ failed: number; stuck: number }[]>`
      SELECT
        count(*) FILTER (WHERE o."paymentStatus" = 'FAILED')::int AS failed,
        count(*) FILTER (
          WHERE o."paymentStatus" = 'ATTEMPTING' AND NOT EXISTS (
            SELECT 1 FROM "PaymentAttempt" a
            WHERE a."orderId" = o."id" AND a."status" = 'ATTEMPTING'
              AND a."createdAt" > now() - make_interval(mins => ${STUCK_AFTER_MINUTES})
          )
        )::int AS stuck
      FROM "Order" o
      WHERE o."paymentStatus" IN ('FAILED', 'ATTEMPTING')`;
    return { failed: row?.failed ?? 0, stuck: row?.stuck ?? 0 };
  }
}
