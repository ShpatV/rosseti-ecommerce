import type { TransactionClient } from '../../db/client.js';
import { InsufficientStockError } from '../../lib/errors.js';

export interface StockLine {
  variantId: string;
  quantity: number;
}

/**
 * Data-access layer for stock.
 *
 * Zero-oversell guarantee: each line is a single conditional UPDATE
 *   UPDATE "ProductVariant" SET "stockQty" = "stockQty" - $qty
 *   WHERE id = $id AND "stockQty" >= $qty
 * Postgres takes a row lock and re-checks the condition after any concurrent
 * writer commits, so two shoppers can never both take the last unit. If any
 * line affects 0 rows we throw, and the surrounding transaction rolls back
 * every earlier decrement. A CHECK (stockQty >= 0) constraint backs this up.
 */
export class InventoryRepository {
  async reserve(tx: TransactionClient, lines: StockLine[]): Promise<void> {
    // Lock rows in a stable order (by id) so multi-item orders cannot deadlock.
    const ordered = [...lines].sort((a, b) => (a.variantId < b.variantId ? -1 : 1));

    for (const line of ordered) {
      const { count } = await tx.productVariant.updateMany({
        where: { id: line.variantId, stockQty: { gte: line.quantity } },
        data: { stockQty: { decrement: line.quantity } },
      });
      if (count === 0) throw new InsufficientStockError(line.variantId);
    }
  }
}
