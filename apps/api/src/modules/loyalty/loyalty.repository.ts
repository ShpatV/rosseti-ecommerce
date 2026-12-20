import { Prisma, type TransactionClient } from '../../db/client.js';
import { promotionSelect } from '../promotions/promotions.repository.js';

export interface LoyaltyRow {
  phoneKey: string;
  name: string;
  phone: string;
  email: string | null;
  customerId: string | null;
  orderCount: number;
  spentCents: number;
  lastOrderAt: Date;
  ordersSinceReward: number;
  suggested: boolean;
  reward: {
    id: string;
    code: string;
    type: 'PERCENT' | 'FIXED';
    value: number;
    createdAt: Date;
    endsAt: Date | null;
    redeemed: boolean;
  } | null;
}

type RawRow = Omit<LoyaltyRow, 'reward' | 'spentCents'> & {
  spentCents: bigint;
  rewardId: string | null;
  rewardCode: string | null;
  rewardType: 'PERCENT' | 'FIXED' | null;
  rewardValue: number | null;
  rewardCreatedAt: Date | null;
  rewardEndsAt: Date | null;
  rewardRedeemed: boolean | null;
};

/**
 * Repeat buyers grouped by normalised phone (guests and account holders
 * alike), with their latest personal code. Cancelled orders never count.
 * "Suggested" = at least `minOrders` orders since their last reward (or ever),
 * and no unused, still-valid personal code waiting for them.
 */
const buyers = (minOrders: number) => Prisma.sql`
  WITH o AS (
    SELECT "customerPhoneKey" AS k, "createdAt", "totalCents", "customerName", "customerPhone",
           "customerEmail", "customerId", locale
    FROM "Order" WHERE status <> 'CANCELLED'
  ),
  g AS (
    SELECT k, count(*)::int AS order_count, sum("totalCents")::bigint AS spent,
           max("createdAt") AS last_order
    FROM o GROUP BY k HAVING count(*) >= 2
  ),
  r AS (
    SELECT DISTINCT ON ("phoneKey") "phoneKey" AS k, id, code, type, value, "createdAt", "endsAt",
           ("redemptionCount" > 0) AS redeemed,
           (active AND "redemptionCount" < coalesce("maxRedemptions", 2147483647)
              AND ("endsAt" IS NULL OR "endsAt" > now())) AS live
    FROM "Promotion" WHERE "phoneKey" IS NOT NULL
    ORDER BY "phoneKey", "createdAt" DESC
  ),
  rows AS (
    SELECT g.k AS "phoneKey", l."customerName" AS name, l."customerPhone" AS phone,
           l.email, l."customerId", g.order_count AS "orderCount", g.spent AS "spentCents",
           g.last_order AS "lastOrderAt", s.since AS "ordersSinceReward",
           (s.since >= ${minOrders} AND NOT coalesce(r.live, false)) AS suggested,
           r.id AS "rewardId", r.code AS "rewardCode", r.type::text AS "rewardType",
           r.value AS "rewardValue", r."createdAt" AS "rewardCreatedAt",
           r."endsAt" AS "rewardEndsAt", r.redeemed AS "rewardRedeemed"
    FROM g
    LEFT JOIN r ON r.k = g.k
    CROSS JOIN LATERAL (
      SELECT o."customerName", o."customerPhone", o."customerId",
             coalesce(o."customerEmail", c.email) AS email
      FROM o LEFT JOIN "Customer" c ON c.id = o."customerId"
      WHERE o.k = g.k ORDER BY o."createdAt" DESC LIMIT 1
    ) l
    CROSS JOIN LATERAL (
      SELECT count(*)::int AS since FROM o
      WHERE o.k = g.k AND (r."createdAt" IS NULL OR o."createdAt" > r."createdAt")
    ) s
  )`;

/** Back-office loyalty reads. Callers set a staff RLS context on `tx`. */
export class LoyaltyRepository {
  async list(
    tx: TransactionClient,
    minOrders: number,
    onlySuggested: boolean,
    page: number,
    pageSize: number,
  ) {
    const where = onlySuggested ? Prisma.sql`WHERE suggested` : Prisma.empty;
    const [raw, [counts]] = await Promise.all([
      tx.$queryRaw<RawRow[]>`${buyers(minOrders)}
        SELECT * FROM rows ${where}
        ORDER BY suggested DESC, "orderCount" DESC, "lastOrderAt" DESC, "phoneKey"
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      tx.$queryRaw<{ total: number; suggested: number }[]>`${buyers(minOrders)}
        SELECT count(*) FILTER (WHERE ${onlySuggested ? Prisma.sql`suggested` : Prisma.sql`TRUE`})::int AS total,
               count(*) FILTER (WHERE suggested)::int AS suggested
        FROM rows`,
    ]);
    const items: LoyaltyRow[] = raw.map(
      ({
        rewardId,
        rewardCode,
        rewardType,
        rewardValue,
        rewardCreatedAt,
        rewardEndsAt,
        rewardRedeemed,
        spentCents,
        ...r
      }) => ({
        ...r,
        spentCents: Number(spentCents),
        reward: rewardId
          ? {
              id: rewardId,
              code: rewardCode!,
              type: rewardType!,
              value: rewardValue!,
              createdAt: rewardCreatedAt!,
              endsAt: rewardEndsAt,
              redeemed: !!rewardRedeemed,
            }
          : null,
      }),
    );
    return { items, total: counts?.total ?? 0, suggestedCount: counts?.suggested ?? 0 };
  }

  /** Who a reward is for: details from their latest order. */
  latestOrder(tx: TransactionClient, phoneKey: string) {
    return tx.order.findFirst({
      where: { customerPhoneKey: phoneKey, status: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
      select: {
        customerName: true,
        customerEmail: true,
        locale: true,
        customer: { select: { email: true } },
      },
    });
  }

  createReward(tx: TransactionClient, data: Prisma.PromotionCreateInput) {
    return tx.promotion.create({ data, select: promotionSelect });
  }
}
