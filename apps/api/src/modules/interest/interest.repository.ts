import { Prisma, type PrismaClient, type TransactionClient } from '../../db/client.js';
import { SHOP_TIME_ZONE, type DateRange } from '../reports/reports.schemas.js';

type Db = PrismaClient | TransactionClient;
interface Counted {
  first: string;
  second: string;
  count: number;
}
interface PeriodRow {
  id: string | null;
  name: string;
  period: number;
  views: number;
}

const tz = SHOP_TIME_ZONE;

/** `hour` is stored in UTC; the bounds are shop-local dates. */
const inRange = (r: DateRange) => Prisma.sql`
  h."hour" >= ((${r.from}::date)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'
  AND h."hour" < ((${r.to}::date + 1)::timestamp AT TIME ZONE ${tz}) AT TIME ZONE 'UTC'`;

const localTime = Prisma.sql`((h."hour" AT TIME ZONE 'UTC') AT TIME ZONE ${tz})`;

const periodOf = (r: DateRange, days: number) =>
  Prisma.sql`((${localTime}::date - ${r.from}::date) / ${days}::int)`;

/**
 * Product view totals. Holds no shopper data, so no RLS context is needed.
 * Batches are written in key order, so two API replicas saving at the same
 * moment wait for each other instead of deadlocking.
 */
export class InterestRepository {
  /** `first` = slug, `second` = hour. Unknown and hidden products are skipped. */
  async addViews(tx: TransactionClient, rows: Counted[]) {
    await tx.$executeRaw`
      INSERT INTO "ProductViewHourly" ("productId", "hour", "views")
      SELECT p."id", v.hour, v.views
      FROM unnest(${rows.map((r) => r.first)}::text[], ${rows.map((r) => r.second)}::timestamp[],
                  ${rows.map((r) => r.count)}::int[]) AS v(slug, hour, views)
      JOIN "Product" p ON p."slug" = v.slug AND p."status" = 'ACTIVE'
      ORDER BY p."id", v.hour
      ON CONFLICT ("productId", "hour")
      DO UPDATE SET "views" = "ProductViewHourly"."views" + EXCLUDED."views"`;
  }

  /** `first` and `second` are the two slugs. */
  async addPairs(tx: TransactionClient, rows: Counted[]) {
    await tx.$executeRaw`
      INSERT INTO "ProductCoView" ("productAId", "productBId", "count")
      SELECT LEAST(a."id", b."id"), GREATEST(a."id", b."id"), v.n
      FROM unnest(${rows.map((r) => r.first)}::text[], ${rows.map((r) => r.second)}::text[],
                  ${rows.map((r) => r.count)}::int[]) AS v(a, b, n)
      JOIN "Product" a ON a."slug" = v.a AND a."status" = 'ACTIVE'
      JOIN "Product" b ON b."slug" = v.b AND b."status" = 'ACTIVE'
      ORDER BY 1, 2
      ON CONFLICT ("productAId", "productBId")
      DO UPDATE SET "count" = "ProductCoView"."count" + EXCLUDED."count"`;
  }

  byProduct(db: Db, r: DateRange, days: number, limit: number) {
    return db.$queryRaw<PeriodRow[]>`
      WITH top AS (
        SELECT h."productId", SUM(h."views") AS total
        FROM "ProductViewHourly" h WHERE ${inRange(r)}
        GROUP BY h."productId"
        ORDER BY total DESC, h."productId" LIMIT ${limit}
      )
      SELECT p."id", p."name", x.period, x.views
      FROM top
      JOIN "Product" p ON p."id" = top."productId"
      JOIN LATERAL (
        SELECT ${periodOf(r, days)} AS period, SUM(h."views")::int AS views
        FROM "ProductViewHourly" h
        WHERE h."productId" = top."productId" AND ${inRange(r)}
        GROUP BY 1
      ) x ON true
      ORDER BY top.total DESC, p."id", x.period`;
  }

  byCategory(db: Db, r: DateRange, days: number) {
    return db.$queryRaw<PeriodRow[]>`
      SELECT id, name, period, views FROM (
        SELECT x.*, SUM(views) OVER (PARTITION BY id) AS total
        FROM (
          SELECT c."id" AS id, COALESCE(c."name", 'No category') AS name,
                 ${periodOf(r, days)} AS period, SUM(h."views")::int AS views
          FROM "ProductViewHourly" h
          JOIN "Product" p ON p."id" = h."productId"
          LEFT JOIN "Category" c ON c."id" = p."categoryId"
          WHERE ${inRange(r)}
          GROUP BY 1, 2, 3
        ) x
      ) y
      ORDER BY total DESC, name, id, period`;
  }

  byHour(db: Db, r: DateRange) {
    return db.$queryRaw<{ weekday: number; hour: number; views: number }[]>`
      SELECT EXTRACT(isodow FROM ${localTime})::int AS weekday,
             EXTRACT(hour FROM ${localTime})::int AS hour,
             SUM(h."views")::int AS views
      FROM "ProductViewHourly" h WHERE ${inRange(r)}
      GROUP BY 1, 2`;
  }

  async total(db: Db, r: DateRange) {
    const [row] = await db.$queryRaw<{ views: number }[]>`
      SELECT COALESCE(SUM(h."views"), 0)::int AS views
      FROM "ProductViewHourly" h WHERE ${inRange(r)}`;
    return row?.views ?? 0;
  }
}
