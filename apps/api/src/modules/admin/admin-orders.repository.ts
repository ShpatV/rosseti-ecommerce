import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';
import { LOW_STOCK_THRESHOLD } from '../catalog/catalog.schemas.js';
import {
  parseOrderNumber,
  type ListInventoryQuery,
  type OrderStatus,
} from './admin-orders.schemas.js';

const orderDetail = {
  id: true,
  number: true,
  status: true,
  paymentMethod: true,
  paymentStatus: true,
  paidAt: true,
  subtotalCents: true,
  discountCents: true,
  deliveryCents: true,
  totalCents: true,
  promotionId: true,
  promotionCode: true,
  customerName: true,
  customerPhone: true,
  customerEmail: true,
  shippingAddress: true,
  shippingCity: true,
  createdAt: true,
  updatedAt: true,
  items: {
    select: {
      id: true,
      variantId: true,
      productName: true,
      sku: true,
      size: true,
      color: true,
      quantity: true,
      unitPriceCents: true,
    },
  },
} satisfies Prisma.OrderSelect;

/** Data access for the back office. Callers set the RLS context on `tx`. */
export class AdminOrdersRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /** Orders matching a free-text search: number, name or phone digits. */
  async searchWhere(tx: TransactionClient, q?: string): Promise<Prisma.OrderWhereInput> {
    if (!q) return {};
    const or: Prisma.OrderWhereInput[] = [
      { customerName: { contains: q, mode: 'insensitive' } },
      { customerEmail: { contains: q, mode: 'insensitive' } },
    ];
    const number = parseOrderNumber(q);
    if (number !== undefined) or.push({ number });
    const digits = q.replace(/\D/g, '');
    if (digits.length >= 4) {
      // Phones are stored as typed ("+383 44 …"), so compare digits only.
      const rows = await tx.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "Order"
        WHERE regexp_replace("customerPhone", '[^0-9]', '', 'g') LIKE ${`%${digits}%`}
        LIMIT 500`;
      if (rows.length) or.push({ id: { in: rows.map((r) => r.id) } });
    }
    return { OR: or };
  }

  async listOrders(
    tx: TransactionClient,
    where: Prisma.OrderWhereInput,
    page: number,
    pageSize: number,
  ) {
    const [rows, total, grouped, paymentGrouped] = await Promise.all([
      tx.order.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { number: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          number: true,
          status: true,
          paymentMethod: true,
          paymentStatus: true,
          totalCents: true,
          customerName: true,
          customerPhone: true,
          shippingCity: true,
          createdAt: true,
          items: { select: { quantity: true } },
        },
      }),
      tx.order.count({ where }),
      tx.order.groupBy({ by: ['status'], _count: { _all: true } }),
      tx.order.groupBy({ by: ['paymentStatus'], _count: { _all: true } }),
    ]);
    return { rows, total, grouped, paymentGrouped };
  }

  findOrder(tx: TransactionClient, id: string) {
    return tx.order.findUnique({ where: { id }, select: orderDetail });
  }

  /** Conditional update: only moves the order if nobody changed it meanwhile. */
  async moveStatus(tx: TransactionClient, id: string, from: OrderStatus, to: OrderStatus) {
    const { count } = await tx.order.updateMany({
      where: { id, status: from },
      data: { status: to },
    });
    return count === 1;
  }

  async history(tx: TransactionClient, orderId: string) {
    const entries = await tx.auditLog.findMany({
      where: { entity: 'Order', entityId: orderId, action: 'order.status' },
      orderBy: { createdAt: 'asc' },
      select: { actorId: true, data: true, createdAt: true },
    });
    const actorIds = [...new Set(entries.map((e) => e.actorId).filter((a): a is string => !!a))];
    const staff = actorIds.length
      ? await tx.staffUser.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, email: true },
        })
      : [];
    const email = new Map(staff.map((s) => [s.id, s.email]));
    return entries.map((e) => {
      const d = (e.data ?? {}) as { from?: string; to?: string; note?: string };
      return {
        from: d.from ?? null,
        to: d.to ?? null,
        note: d.note ?? null,
        actor: e.actorId ? (email.get(e.actorId) ?? null) : null,
        at: e.createdAt,
      };
    });
  }

  /** `db` must carry a staff RLS context: the waiting list is protected. */
  async listInventory(
    q: ListInventoryQuery,
    lowStockAt = LOW_STOCK_THRESHOLD,
    db: TransactionClient = this.prisma,
  ) {
    const base: Prisma.ProductVariantWhereInput = {
      product: { status: { not: 'ARCHIVED' } },
      ...(q.q
        ? {
            OR: [
              { sku: { contains: q.q, mode: 'insensitive' } },
              { product: { name: { contains: q.q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const low: Prisma.ProductVariantWhereInput = {
      stockQty: { gt: 0, lte: lowStockAt },
    };
    const out: Prisma.ProductVariantWhereInput = { stockQty: 0 };
    // Sizes customers asked to be told about.
    const wanted: Prisma.ProductVariantWhereInput = {
      stockAlerts: { some: { notifiedAt: null } },
    };
    const extra = { low, out, wanted, all: null }[q.filter];
    const where = extra ? { AND: [base, extra] } : base;

    const [rows, total, all, lowCount, outCount, wantedCount] = await Promise.all([
      db.productVariant.findMany({
        where,
        orderBy: [{ stockQty: 'asc' }, { product: { name: 'asc' } }, { sku: 'asc' }],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: {
          id: true,
          sku: true,
          size: true,
          color: true,
          stockQty: true,
          product: { select: { id: true, name: true, status: true } },
          _count: { select: { stockAlerts: { where: { notifiedAt: null } } } },
        },
      }),
      db.productVariant.count({ where }),
      db.productVariant.count({ where: base }),
      db.productVariant.count({ where: { AND: [base, low] } }),
      db.productVariant.count({ where: { AND: [base, out] } }),
      db.productVariant.count({ where: { AND: [base, wanted] } }),
    ]);
    return {
      rows: rows.map(({ _count, ...r }) => ({ ...r, waiting: _count.stockAlerts })),
      total,
      counts: { all, low: lowCount, out: outCount, wanted: wantedCount },
    };
  }
}
