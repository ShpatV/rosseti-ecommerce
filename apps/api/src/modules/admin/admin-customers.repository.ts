import { Prisma, type TransactionClient } from '../../db/client.js';
import { phoneDigits, type CustomerSort } from './admin-customers.schemas.js';

export interface CustomerRow {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  city: string | null;
  createdAt: Date;
  lastLoginAt: Date | null;
  hasAccount: boolean;
  orderCount: number;
  spentCents: number;
  lastOrderAt: Date | null;
}

const ORDER_BY: Record<CustomerSort, Prisma.Sql> = {
  recent: Prisma.sql`c."createdAt" DESC, c.id`,
  spend: Prisma.sql`"spentCents" DESC, c."createdAt" DESC, c.id`,
  orders: Prisma.sql`"orderCount" DESC, c."createdAt" DESC, c.id`,
};

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (m) => `\\${m}`);

/** Back-office customer reads. Callers set a staff RLS context on `tx`. */
export class AdminCustomersRepository {
  private searchSql(q?: string): Prisma.Sql {
    if (!q) return Prisma.sql`TRUE`;
    const like = `%${escapeLike(q)}%`;
    const digits = phoneDigits(q);
    return Prisma.sql`(c.name ILIKE ${like} OR c.email ILIKE ${like}${
      digits
        ? Prisma.sql` OR regexp_replace(coalesce(c.phone, ''), '[^0-9]', '', 'g') LIKE ${`%${digits}%`}`
        : Prisma.empty
    })`;
  }

  /** One query: customers with their order count, spend (not cancelled) and last order. */
  async list(
    tx: TransactionClient,
    q: string | undefined,
    sort: CustomerSort,
    page: number,
    pageSize: number,
  ) {
    const where = this.searchSql(q);
    const [rows, [count]] = await Promise.all([
      tx.$queryRaw<(Omit<CustomerRow, 'spentCents'> & { spentCents: bigint })[]>`
        SELECT c.id, c.email, c.name, c.phone, c.city, c."createdAt", c."lastLoginAt",
               (c."passwordHash" IS NOT NULL) AS "hasAccount",
               coalesce(s.order_count, 0)::int AS "orderCount",
               coalesce(s.spent, 0)::bigint AS "spentCents",
               s.last_order AS "lastOrderAt"
        FROM "Customer" c
        LEFT JOIN LATERAL (
          SELECT count(*) AS order_count,
                 sum(o."totalCents") FILTER (WHERE o.status <> 'CANCELLED') AS spent,
                 max(o."createdAt") AS last_order
          FROM "Order" o WHERE o."customerId" = c.id
        ) s ON TRUE
        WHERE ${where}
        ORDER BY ${ORDER_BY[sort]}
        LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
      tx.$queryRaw<{ total: number }[]>`
        SELECT count(*)::int AS total FROM "Customer" c WHERE ${where}`,
    ]);
    return {
      rows: rows.map((r) => ({ ...r, spentCents: Number(r.spentCents) })),
      total: count?.total ?? 0,
    };
  }

  findOne(tx: TransactionClient, id: string) {
    return tx.customer.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        address: true,
        city: true,
        createdAt: true,
        lastLoginAt: true,
        passwordHash: true,
      },
    });
  }

  async stats(tx: TransactionClient, customerId: string) {
    const [orderCount, spent] = await Promise.all([
      tx.order.count({ where: { customerId } }),
      tx.order.aggregate({
        where: { customerId, status: { not: 'CANCELLED' } },
        _sum: { totalCents: true },
        _count: { _all: true },
      }),
    ]);
    return { orderCount, spentCents: spent._sum.totalCents ?? 0, paidOrders: spent._count._all };
  }

  recentOrders(tx: TransactionClient, customerId: string, take = 50) {
    return tx.order.findMany({
      where: { customerId },
      orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
      take,
      select: {
        id: true,
        number: true,
        status: true,
        paymentMethod: true,
        totalCents: true,
        createdAt: true,
        items: { select: { quantity: true } },
      },
    });
  }
}
