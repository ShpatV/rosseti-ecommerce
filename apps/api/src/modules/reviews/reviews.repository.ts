import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';

type Db = PrismaClient | TransactionClient;
export type ReviewStatus = 'PENDING' | 'APPROVED' | 'HIDDEN';

export class ReviewsRepository {
  product(db: Db, slug: string) {
    return db.product.findFirst({ where: { slug, status: 'ACTIVE' }, select: { id: true } });
  }

  /** The order with only what is needed to check it. Callers set a privileged RLS context. */
  order(tx: TransactionClient, number: number, productId: string) {
    return tx.order.findUnique({
      where: { number },
      select: {
        id: true,
        status: true,
        customerPhoneKey: true,
        customerEmail: true,
        items: { where: { variant: { productId } }, take: 1, select: { id: true } },
      },
    });
  }

  create(tx: TransactionClient, data: Prisma.ProductReviewUncheckedCreateInput) {
    return tx.productReview.create({ data, select: { id: true } });
  }

  async rating(db: Db, productId: string) {
    const r = await db.productReview.aggregate({
      where: { productId, status: 'APPROVED' },
      _avg: { rating: true },
      _count: true,
    });
    return r._count
      ? { average: Math.round((r._avg.rating ?? 0) * 10) / 10, count: r._count }
      : null;
  }

  /** What shoppers see. Never the order or who placed it. */
  approved(db: Db, productId: string, take: number) {
    return db.productReview.findMany({
      where: { productId, status: 'APPROVED' },
      orderBy: { createdAt: 'desc' },
      take,
      select: { id: true, authorName: true, rating: true, body: true, createdAt: true },
    });
  }

  async page(db: Db, status: ReviewStatus, page: number, pageSize: number) {
    const [items, total] = await Promise.all([
      db.productReview.findMany({
        where: { status },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          authorName: true,
          rating: true,
          body: true,
          status: true,
          createdAt: true,
          product: { select: { id: true, name: true, slug: true } },
        },
      }),
      db.productReview.count({ where: { status } }),
    ]);
    return { items, total };
  }

  async counts(db: Db) {
    const rows = await db.productReview.groupBy({ by: ['status'], _count: { _all: true } });
    const of = (s: ReviewStatus) => rows.find((r) => r.status === s)?._count._all ?? 0;
    return { PENDING: of('PENDING'), APPROVED: of('APPROVED'), HIDDEN: of('HIDDEN') };
  }

  async setStatus(tx: TransactionClient, id: string, status: ReviewStatus) {
    const { count } = await tx.productReview.updateMany({ where: { id }, data: { status } });
    return count > 0;
  }
}
