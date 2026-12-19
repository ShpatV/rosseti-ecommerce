import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { InventoryRepository } from '../../src/modules/inventory/inventory.repository.js';
import { InsufficientStockError } from '../../src/lib/errors.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const inventory = new InventoryRepository();

const reserve = (lines: { variantId: string; quantity: number }[]) =>
  prisma.$transaction((tx) => inventory.reserve(tx, lines));

describe('InventoryRepository.reserve (zero-oversell)', () => {
  beforeEach(() => resetDatabase(admin));
  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('decrements stock when enough is available', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });

    await reserve([{ variantId: variant.id, quantity: 2 }]);

    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(3);
  });

  it('allows reserving the exact remaining stock', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 2 });

    await reserve([{ variantId: variant.id, quantity: 2 }]);

    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(0);
  });

  it('throws InsufficientStockError and leaves stock untouched when not enough', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 1 });

    await expect(reserve([{ variantId: variant.id, quantity: 2 }])).rejects.toBeInstanceOf(
      InsufficientStockError,
    );

    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(1);
  });

  it('throws InsufficientStockError for an unknown variant', async () => {
    await expect(
      reserve([{ variantId: '00000000-0000-0000-0000-000000000000', quantity: 1 }]),
    ).rejects.toBeInstanceOf(InsufficientStockError);
  });

  it('is all-or-nothing across multiple lines', async () => {
    const a = await createProductWithVariant(prisma, { stockQty: 10 });
    const b = await createProductWithVariant(prisma, { stockQty: 0 });

    await expect(
      reserve([
        { variantId: a.variant.id, quantity: 3 },
        { variantId: b.variant.id, quantity: 1 },
      ]),
    ).rejects.toBeInstanceOf(InsufficientStockError);

    const afterA = await prisma.productVariant.findUniqueOrThrow({ where: { id: a.variant.id } });
    expect(afterA.stockQty).toBe(10);
  });

  it('never oversells when 50 shoppers race for 10 units', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 10 });

    const results = await Promise.allSettled(
      Array.from({ length: 50 }, () => reserve([{ variantId: variant.id, quantity: 1 }])),
    );

    const succeeded = results.filter((r) => r.status === 'fulfilled');
    const failed = results.filter((r) => r.status === 'rejected');
    expect(succeeded).toHaveLength(10);
    expect(failed).toHaveLength(40);
    for (const f of failed) {
      expect((f as PromiseRejectedResult).reason).toBeInstanceOf(InsufficientStockError);
    }

    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(0);
  });

  it('never oversells with mixed quantities and does not deadlock on multi-line orders', async () => {
    const a = await createProductWithVariant(prisma, { stockQty: 20 });
    const b = await createProductWithVariant(prisma, { stockQty: 20 });

    // Half the orders list the lines in reverse order: a naive implementation deadlocks here.
    const attempts = Array.from({ length: 40 }, (_, i) => {
      const lines = [
        { variantId: a.variant.id, quantity: (i % 3) + 1 },
        { variantId: b.variant.id, quantity: 1 },
      ];
      return reserve(i % 2 === 0 ? lines : lines.reverse()).then(
        () => (i % 3) + 1,
        (err: unknown) => {
          if (!(err instanceof InsufficientStockError)) throw err;
          return 0;
        },
      );
    });
    const reservedFromA = (await Promise.all(attempts)).reduce((sum, q) => sum + q, 0);

    const afterA = await prisma.productVariant.findUniqueOrThrow({ where: { id: a.variant.id } });
    const afterB = await prisma.productVariant.findUniqueOrThrow({ where: { id: b.variant.id } });
    expect(afterA.stockQty).toBeGreaterThanOrEqual(0);
    expect(afterB.stockQty).toBeGreaterThanOrEqual(0);
    expect(afterA.stockQty).toBe(20 - reservedFromA);
  });
});
