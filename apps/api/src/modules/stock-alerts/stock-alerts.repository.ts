import type { TransactionClient } from '../../db/client.js';
import type { SubscribeInput } from './stock-alerts.schemas.js';

export interface WaitingAlert {
  id: string;
  email: string;
  locale: string;
}

/** Waiting lists for sold-out sizes. Callers set a privileged RLS context. */
export class StockAlertsRepository {
  variant(tx: TransactionClient, id: string) {
    return tx.productVariant.findUnique({
      where: { id },
      select: { stockQty: true, product: { select: { status: true } } },
    });
  }

  /** Adds the email, or puts an already-told one back on the list. */
  upsert(tx: TransactionClient, input: SubscribeInput) {
    return tx.stockAlert.upsert({
      where: { variantId_email: { variantId: input.variantId, email: input.email } },
      create: input,
      update: { locale: input.locale, notifiedAt: null },
      select: { id: true },
    });
  }

  /** Of these variants, the ones now in stock with someone waiting. */
  async restockedWithWaiting(tx: TransactionClient, variantIds: string[]) {
    if (!variantIds.length) return [];
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT v."id" FROM "ProductVariant" v
      WHERE v."id" = ANY(${variantIds}::uuid[]) AND v."stockQty" > 0
        AND EXISTS (SELECT 1 FROM "StockAlert" a WHERE a."variantId" = v."id" AND a."notifiedAt" IS NULL)
      ORDER BY v."id"`;
    return rows.map((r) => r.id);
  }

  /** Marks everyone waiting as told, if the size is (still) in stock. */
  claim(tx: TransactionClient, variantId: string) {
    return tx.$queryRaw<WaitingAlert[]>`
      UPDATE "StockAlert" a SET "notifiedAt" = now()
      FROM "ProductVariant" v
      WHERE a."variantId" = ${variantId}::uuid AND a."notifiedAt" IS NULL
        AND v."id" = a."variantId" AND v."stockQty" > 0
      RETURNING a."id", a."email", a."locale"`;
  }

  release(tx: TransactionClient, ids: string[]) {
    return tx.stockAlert.updateMany({ where: { id: { in: ids } }, data: { notifiedAt: null } });
  }

  /** Waiting counts per variant (pending only). */
  async waiting(tx: TransactionClient, variantIds: string[]) {
    if (!variantIds.length) return new Map<string, number>();
    const rows = await tx.stockAlert.groupBy({
      by: ['variantId'],
      where: { variantId: { in: variantIds }, notifiedAt: null },
      _count: { _all: true },
    });
    return new Map(rows.map((r) => [r.variantId, r._count._all]));
  }
}
