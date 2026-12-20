import type { TransactionClient } from '../../db/client.js';

export interface StockAlertItem {
  variantId: string;
  productId: string;
  productName: string;
  size: string;
  color: string;
  sku: string;
  stockQty: number;
}

const RECENT_ORDERS = 6;
const STOCK_ITEMS = 8;

/** Reads for the admin bell and the stock digest. Callers set the RLS context. */
export class AlertsRepository {
  async seenAt(tx: TransactionClient, staffId: string) {
    const s = await tx.staffUser.findUnique({
      where: { id: staffId },
      select: { alertsSeenAt: true },
    });
    return s?.alertsSeenAt ?? null;
  }

  async markSeen(tx: TransactionClient, staffId: string, at: Date) {
    await tx.staffUser.update({ where: { id: staffId }, data: { alertsSeenAt: at } });
  }

  recentOrders(tx: TransactionClient) {
    return tx.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: RECENT_ORDERS,
      select: {
        id: true,
        number: true,
        status: true,
        customerName: true,
        totalCents: true,
        createdAt: true,
      },
    });
  }

  countOrdersSince(tx: TransactionClient, since: Date) {
    return tx.order.count({ where: { createdAt: { gt: since } } });
  }

  /** Sold-out and low sizes of live products, sold-out first, then fewest left. */
  async stock(tx: TransactionClient, lowStockAt: number, limit: number | null = STOCK_ITEMS) {
    const [items, [counts]] = await Promise.all([
      tx.$queryRaw<StockAlertItem[]>`
        SELECT v."id" AS "variantId", p."id" AS "productId", p."name" AS "productName",
               v."size", v."color", v."sku", v."stockQty"
        FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
        WHERE p."status" <> 'ARCHIVED' AND v."stockQty" <= ${lowStockAt}
        ORDER BY v."stockQty", p."name", v."size", v."id"
        LIMIT ${limit ?? 1000}`,
      tx.$queryRaw<{ low: number; out: number }[]>`
        SELECT count(*) FILTER (WHERE v."stockQty" BETWEEN 1 AND ${lowStockAt})::int AS low,
               count(*) FILTER (WHERE v."stockQty" <= 0)::int AS out
        FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
        WHERE p."status" <> 'ARCHIVED'`,
    ]);
    return { low: counts?.low ?? 0, out: counts?.out ?? 0, items };
  }
}
