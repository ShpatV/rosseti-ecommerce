import type { PrismaClient, TransactionClient } from '../../db/client.js';
import type { CreatePromotionInput, UpdatePromotionInput } from './promotions.schemas.js';

type Db = PrismaClient | TransactionClient;

export const promotionSelect = {
  id: true,
  code: true,
  description: true,
  type: true,
  value: true,
  minSubtotalCents: true,
  maxRedemptions: true,
  redemptionCount: true,
  active: true,
  startsAt: true,
  endsAt: true,
  phoneKey: true,
  createdAt: true,
  updatedAt: true,
  version: true,
} as const;

export class PromotionsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByCode(db: Db, code: string) {
    return db.promotion.findUnique({ where: { code }, select: promotionSelect });
  }

  /**
   * Counts one use, only if the code is still live and under its limit.
   * A single conditional UPDATE, so concurrent checkouts cannot overshoot.
   */
  async redeem(tx: TransactionClient, id: string): Promise<boolean> {
    const n = await tx.$executeRaw`
      UPDATE "Promotion"
      SET "redemptionCount" = "redemptionCount" + 1, "updatedAt" = now()
      WHERE "id" = ${id}::uuid
        AND "active"
        AND ("maxRedemptions" IS NULL OR "redemptionCount" < "maxRedemptions")
        AND ("startsAt" IS NULL OR "startsAt" <= now())
        AND ("endsAt" IS NULL OR "endsAt" > now())`;
    return n === 1;
  }

  /** Gives a use back (cancelled order). */
  async release(tx: TransactionClient, id: string): Promise<void> {
    await tx.$executeRaw`
      UPDATE "Promotion"
      SET "redemptionCount" = GREATEST("redemptionCount" - 1, 0), "updatedAt" = now()
      WHERE "id" = ${id}::uuid`;
  }

  list() {
    return this.prisma.promotion.findMany({
      orderBy: [{ active: 'desc' }, { createdAt: 'desc' }],
      select: promotionSelect,
    });
  }

  create(tx: TransactionClient, data: CreatePromotionInput) {
    return tx.promotion.create({ data, select: promotionSelect });
  }

  update(tx: TransactionClient, id: string, data: Omit<UpdatePromotionInput, 'version'>) {
    return tx.promotion.update({ where: { id }, data, select: promotionSelect });
  }
}
