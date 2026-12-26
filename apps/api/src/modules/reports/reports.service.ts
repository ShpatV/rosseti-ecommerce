import { lowStockOf, type StockPolicy } from '../catalog/catalog.schemas.js';
import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { ReportsRepository } from './reports.repository.js';
import { csvCell } from '../../lib/csv.js';
import { euros, previousRange, type DateRange } from './reports.schemas.js';

export const CSV_HEADER = [
  'order',
  'date',
  'status',
  'payment',
  'city',
  'items',
  'subtotal',
  'discount',
  'delivery',
  'total',
  'code',
];

/** Sales and operations figures for the back office. Read-only. */
export class ReportsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: ReportsRepository,
    private readonly stock?: StockPolicy,
  ) {}

  private read<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      return fn(tx);
    });
  }

  sales(actor: StaffActor, range: DateRange) {
    return this.read(actor, async (tx) => {
      const [totals, prev, daily, topProducts, byPayment, byCity] = await Promise.all([
        this.repo.totals(tx, range),
        this.repo.totals(tx, previousRange(range)),
        this.repo.daily(tx, range),
        this.repo.topProducts(tx, range),
        this.repo.byPayment(tx, range),
        this.repo.byCity(tx, range),
      ]);
      return {
        range,
        totals: {
          revenueCents: totals.revenueCents,
          orders: totals.orders,
          averageOrderCents: totals.orders ? Math.round(totals.revenueCents / totals.orders) : 0,
          units: totals.units,
          discountCents: totals.discountCents,
          cancelledOrders: totals.cancelledOrders,
        },
        previous: { revenueCents: prev.revenueCents, orders: prev.orders },
        daily,
        topProducts,
        byPayment,
        byCity,
      };
    });
  }

  async ordersCsv(actor: StaffActor, range: DateRange): Promise<string> {
    const rows = await this.read(actor, (tx) => this.repo.ordersForExport(tx, range));
    const lines = rows.map((r) =>
      [
        formatOrderNumber(r.number),
        r.local,
        r.status,
        r.payment,
        r.city,
        Number(r.items),
        euros(r.subtotal),
        euros(r.discount),
        euros(r.delivery),
        euros(r.total),
        r.code,
      ]
        .map(csvCell)
        .join(','),
    );
    return [CSV_HEADER.join(','), ...lines].join('\n') + '\n';
  }

  operations(actor: StaffActor) {
    return lowStockOf(this.stock).then((lowStockAt) =>
      this.read(actor, (tx) => this.repo.operations(tx, lowStockAt)),
    );
  }
}
