import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { OrderService, type CheckoutInput } from '../../src/modules/orders/orders.service.js';
import { InventoryRepository } from '../../src/modules/inventory/inventory.repository.js';
import { InsufficientStockError } from '../../src/lib/errors.js';
import type { JobPublisher } from '../../src/jobs/queue.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

class RecordingPublisher implements JobPublisher {
  jobs: { name: string; data: unknown }[] = [];
  async publish(_tx: unknown, name: string, data: object): Promise<void> {
    this.jobs.push({ name, data });
  }
}

const customer = {
  name: 'Arta Krasniqi',
  phone: '+38344123456',
  address: 'Rr. Nëna Terezë 10',
  city: 'Prishtina',
};

describe('OrderService.checkout', () => {
  let publisher: RecordingPublisher;
  let service: OrderService;

  beforeEach(async () => {
    await resetDatabase(admin);
    publisher = new RecordingPublisher();
    service = new OrderService(prisma, new InventoryRepository(), publisher);
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('creates a CONFIRMED COD order, snapshots prices and decrements stock', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5, priceCents: 3990 });
    const input: CheckoutInput = {
      items: [{ variantId: variant.id, quantity: 2 }],
      paymentMethod: 'COD',
      customer,
    };

    const order = await service.checkout(input);

    expect(order.status).toBe('CONFIRMED');
    expect(order.orderNumber).toBe('RKS-10001');
    expect(order.totalCents).toBe(7980);
    expect(order.items).toEqual([{ variantId: variant.id, quantity: 2, unitPriceCents: 3990 }]);
    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(3);
  });

  it('uses the variant price override when set', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5, priceCents: 3000 });
    await prisma.productVariant.update({ where: { id: variant.id }, data: { priceCents: 3500 } });

    const order = await service.checkout({
      items: [{ variantId: variant.id, quantity: 1 }],
      paymentMethod: 'COD',
      customer,
    });

    expect(order.totalCents).toBe(3500);
  });

  it('creates a PENDING_PAYMENT order for card POS', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });

    const order = await service.checkout({
      items: [{ variantId: variant.id, quantity: 1 }],
      paymentMethod: 'CARD_POS',
      customer,
    });

    expect(order.status).toBe('PENDING_PAYMENT');
  });

  it('publishes an order.created job for fulfillment', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });

    const order = await service.checkout({
      items: [{ variantId: variant.id, quantity: 1 }],
      paymentMethod: 'COD',
      customer,
    });

    expect(publisher.jobs).toEqual([{ name: 'order.created', data: { orderId: order.id } }]);
  });

  it('merges duplicate lines for the same variant', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 3 });

    const order = await service.checkout({
      items: [
        { variantId: variant.id, quantity: 2 },
        { variantId: variant.id, quantity: 1 },
      ],
      paymentMethod: 'COD',
      customer,
    });

    expect(order.items).toHaveLength(1);
    expect(order.items[0]?.quantity).toBe(3);
  });

  it('rolls back everything (no order, no job, no stock change) when sold out', async () => {
    const a = await createProductWithVariant(prisma, { stockQty: 5 });
    const b = await createProductWithVariant(prisma, { stockQty: 0 });

    await expect(
      service.checkout({
        items: [
          { variantId: a.variant.id, quantity: 1 },
          { variantId: b.variant.id, quantity: 1 },
        ],
        paymentMethod: 'COD',
        customer,
      }),
    ).rejects.toBeInstanceOf(InsufficientStockError);

    expect(await admin.order.count()).toBe(0);
    const afterA = await prisma.productVariant.findUniqueOrThrow({ where: { id: a.variant.id } });
    expect(afterA.stockQty).toBe(5);
  });

  it('creates exactly as many orders as there is stock under a drop-style rush', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 7 });

    const results = await Promise.allSettled(
      Array.from({ length: 40 }, () =>
        service.checkout({
          items: [{ variantId: variant.id, quantity: 1 }],
          paymentMethod: 'COD',
          customer,
        }),
      ),
    );

    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(7);
    expect(await admin.order.count()).toBe(7);
    const after = await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(0);
  });
});
