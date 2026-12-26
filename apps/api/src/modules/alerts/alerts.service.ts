import type { CustomMadeRepository } from '../custom-made/custom-made.repository.js';
import type { PaymentsRepository } from '../payments/payments.repository.js';
import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import { lowStockOf, type StockPolicy } from '../catalog/catalog.schemas.js';
import type { LoyaltyRepository } from '../loyalty/loyalty.repository.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { AlertsRepository } from './alerts.repository.js';

/** Without a marker yet, orders from the last week count as new. */
const FIRST_LOOK_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export interface AlertPolicy extends StockPolicy {
  get(): Promise<{ loyaltyMinOrders: number }>;
}

/**
 * The admin bell: new orders since this person last looked, sizes running
 * out, and customers due a loyalty reward. Read-only apart from the marker.
 */
export class AlertsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: AlertsRepository,
    private readonly loyalty: LoyaltyRepository,
    private readonly settings: AlertPolicy,
    private readonly payments?: PaymentsRepository,
    private readonly custom?: CustomMadeRepository,
  ) {}

  private asStaff<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      return fn(tx);
    });
  }

  async feed(actor: StaffActor) {
    const [lowStockAt, { loyaltyMinOrders }] = await Promise.all([
      lowStockOf(this.settings),
      this.settings.get(),
    ]);
    return this.asStaff(actor, async (tx) => {
      const seenAt = await this.repo.seenAt(tx, actor.id);
      const since = seenAt ?? new Date(Date.now() - FIRST_LOOK_WINDOW_MS);
      const [orders, unread, stock, loyalty, payments, waiting] = await Promise.all([
        this.repo.recentOrders(tx),
        this.repo.countOrdersSince(tx, since),
        this.repo.stock(tx, lowStockAt),
        this.loyalty.list(tx, loyaltyMinOrders, true, 1, 1),
        this.payments?.problems(tx) ?? Promise.resolve({ failed: 0, stuck: 0 }),
        this.custom?.countNew(tx) ?? Promise.resolve(0),
      ]);
      return {
        unread,
        seenAt,
        orders: orders.map((o) => ({
          id: o.id,
          number: formatOrderNumber(o.number),
          status: o.status,
          customerName: o.customerName,
          totalCents: o.totalCents,
          createdAt: o.createdAt,
          unread: o.createdAt > since,
        })),
        stock: { ...stock, threshold: lowStockAt },
        loyalty: { suggested: loyalty.suggestedCount },
        payments,
        /** Custom-made requests waiting for a price. */
        custom: { waiting },
      };
    });
  }

  markSeen(actor: StaffActor) {
    return this.asStaff(actor, async (tx) => {
      const seenAt = new Date();
      await this.repo.markSeen(tx, actor.id, seenAt);
      return { seenAt };
    });
  }
}
