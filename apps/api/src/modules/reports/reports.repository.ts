import { Prisma, type TransactionClient } from '../../db/client.js';
import { LOW_STOCK_THRESHOLD } from '../catalog/catalog.schemas.js';
import { SHOP_TIME_ZONE, type DateRange } from './reports.schemas.js';

const tz = SHOP_TIME_ZONE;
const n = (v: bigint | number | null) => Number(v ?? 0);

/** `createdAt` (stored as UTC) inside the shop-local dates, using index-friendly bounds. */
const inRange = (r: DateRange) => Prisma.sql`
  o."createdAt" >= ((${r.from}::date)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'
  AND o."createdAt" < ((${r.to}::date + 1)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'`;

const localTime = Prisma.sql`((o."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${tz})`;

/** Read-only reporting queries. Callers set an admin RLS context on `tx`. */
export class ReportsRepository {
  async totals(tx: TransactionClient, r: DateRange) {
    const [row] = await tx.$queryRaw<
      {
        revenue: bigint | null;
        orders: bigint;
        discount: bigint | null;
        cancelled: bigint;
      }[]
    >`
      SELECT
        SUM(o."totalCents") FILTER (WHERE o."status" <> 'CANCELLED') AS revenue,
        COUNT(*) FILTER (WHERE o."status" <> 'CANCELLED') AS orders,
        SUM(o."discountCents") FILTER (WHERE o."status" <> 'CANCELLED') AS discount,
        COUNT(*) FILTER (WHERE o."status" = 'CANCELLED') AS cancelled
      FROM "Order" o
      WHERE ${inRange(r)}`;
    const [units] = await tx.$queryRaw<{ units: bigint | null }[]>`
      SELECT SUM(i."quantity") AS units
      FROM "OrderItem" i JOIN "Order" o ON o."id" = i."orderId"
      WHERE o."status" <> 'CANCELLED' AND ${inRange(r)}`;
    return {
      revenueCents: n(row?.revenue ?? 0),
      orders: n(row?.orders ?? 0),
      discountCents: n(row?.discount ?? 0),
      cancelledOrders: n(row?.cancelled ?? 0),
      units: n(units?.units ?? 0),
    };
  }

  async daily(tx: TransactionClient, r: DateRange) {
    const rows = await tx.$queryRaw<{ day: string; revenue: bigint | null; orders: bigint }[]>`
      SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
             SUM(o."totalCents") AS revenue,
             COUNT(o."id") AS orders
      FROM generate_series(${r.from}::date, ${r.to}::date, interval '1 day') AS d(day)
      LEFT JOIN "Order" o
        ON o."status" <> 'CANCELLED' AND ${localTime}::date = d.day::date AND ${inRange(r)}
      GROUP BY d.day
      ORDER BY d.day`;
    return rows.map((x) => ({ date: x.day, revenueCents: n(x.revenue), orders: n(x.orders) }));
  }

  async topProducts(tx: TransactionClient, r: DateRange, limit = 10) {
    const rows = await tx.$queryRaw<
      { productId: string; name: string; units: bigint; revenue: bigint }[]
    >`
      SELECT v."productId" AS "productId",
             (array_agg(i."productName" ORDER BY o."createdAt" DESC))[1] AS name,
             SUM(i."quantity") AS units,
             SUM(i."quantity" * i."unitPriceCents") AS revenue
      FROM "OrderItem" i
      JOIN "Order" o ON o."id" = i."orderId"
      JOIN "ProductVariant" v ON v."id" = i."variantId"
      WHERE o."status" <> 'CANCELLED' AND ${inRange(r)}
      GROUP BY v."productId"
      ORDER BY revenue DESC, units DESC
      LIMIT ${limit}`;
    return rows.map((x) => ({
      productId: x.productId,
      name: x.name,
      units: n(x.units),
      revenueCents: n(x.revenue),
    }));
  }

  async byPayment(tx: TransactionClient, r: DateRange) {
    const rows = await tx.$queryRaw<{ method: string; orders: bigint; revenue: bigint }[]>`
      SELECT o."paymentMethod"::text AS method, COUNT(*) AS orders, SUM(o."totalCents") AS revenue
      FROM "Order" o
      WHERE o."status" <> 'CANCELLED' AND ${inRange(r)}
      GROUP BY o."paymentMethod"
      ORDER BY revenue DESC`;
    return rows.map((x) => ({ method: x.method, orders: n(x.orders), revenueCents: n(x.revenue) }));
  }

  async byCity(tx: TransactionClient, r: DateRange, limit = 8) {
    const rows = await tx.$queryRaw<{ city: string; orders: bigint; revenue: bigint }[]>`
      SELECT o."shippingCity" AS city, COUNT(*) AS orders, SUM(o."totalCents") AS revenue
      FROM "Order" o
      WHERE o."status" <> 'CANCELLED' AND ${inRange(r)}
      GROUP BY o."shippingCity"
      ORDER BY revenue DESC, orders DESC
      LIMIT ${limit}`;
    return rows.map((x) => ({ city: x.city, orders: n(x.orders), revenueCents: n(x.revenue) }));
  }

  async ordersForExport(tx: TransactionClient, r: DateRange) {
    return tx.$queryRaw<
      {
        number: number;
        local: string;
        status: string;
        payment: string;
        city: string;
        items: bigint;
        subtotal: number;
        discount: number;
        delivery: number;
        total: number;
        code: string | null;
      }[]
    >`
      SELECT o."number",
             to_char(${localTime}, 'YYYY-MM-DD HH24:MI') AS local,
             o."status"::text AS status,
             o."paymentMethod"::text AS payment,
             o."shippingCity" AS city,
             (SELECT COALESCE(SUM(i."quantity"), 0) FROM "OrderItem" i WHERE i."orderId" = o."id") AS items,
             o."subtotalCents" AS subtotal,
             o."discountCents" AS discount,
             o."deliveryCents" AS delivery,
             o."totalCents" AS total,
             o."promotionCode" AS code
      FROM "Order" o
      WHERE ${inRange(r)}
      ORDER BY o."createdAt", o."number"
      LIMIT 50000`;
  }

  async operations(tx: TransactionClient, lowStockAt = LOW_STOCK_THRESHOLD) {
    const [orders] = await tx.$queryRaw<{ toShip: bigint; shipped: bigint; today: bigint }[]>`
      SELECT
        COUNT(*) FILTER (WHERE o."status" IN ('PENDING_PAYMENT', 'CONFIRMED', 'PAID')) AS "toShip",
        COUNT(*) FILTER (WHERE o."status" = 'SHIPPED') AS shipped,
        COUNT(*) FILTER (
          WHERE ${localTime}::date = (now() AT TIME ZONE ${tz})::date
        ) AS today
      FROM "Order" o`;
    const [stock] = await tx.$queryRaw<{ low: bigint; out: bigint }[]>`
      SELECT
        COUNT(*) FILTER (WHERE v."stockQty" BETWEEN 1 AND ${lowStockAt}) AS low,
        COUNT(*) FILTER (WHERE v."stockQty" = 0) AS out
      FROM "ProductVariant" v JOIN "Product" p ON p."id" = v."productId"
      WHERE p."status" <> 'ARCHIVED'`;
    return {
      toShip: n(orders?.toShip ?? 0),
      shipped: n(orders?.shipped ?? 0),
      ordersToday: n(orders?.today ?? 0),
      lowStock: n(stock?.low ?? 0),
      outOfStock: n(stock?.out ?? 0),
    };
  }
}
