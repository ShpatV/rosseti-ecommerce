import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { bypassesRls, setRlsContext, type RlsContext } from '../../src/db/rls.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';

const prisma = createTestPrisma(); // rosseti_app: RLS applies
const admin = createAdminPrisma();

const asContext = <T>(
  ctx: RlsContext | null,
  fn: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<T>,
) =>
  prisma.$transaction(async (tx) => {
    if (ctx) await setRlsContext(tx, ctx);
    return fn(tx);
  });

async function seedOrderFor(customerId: string, variantId: string) {
  return admin.order.create({
    data: {
      customerId,
      status: 'CONFIRMED',
      paymentMethod: 'COD',
      subtotalCents: 1000,
      totalCents: 1000,
      customerName: 'x',
      customerPhone: '+38344000000',
      customerPhoneKey: '38344000000',
      shippingAddress: 'a',
      shippingCity: 'Prishtina',
      items: {
        create: [
          {
            variantId,
            quantity: 1,
            unitPriceCents: 1000,
            productName: 'Test',
            sku: 'SKU',
            size: 'M',
            color: 'Black',
          },
        ],
      },
    },
  });
}

describe('Row Level Security and least privilege', () => {
  let alice: { id: string };
  let bob: { id: string };

  beforeEach(async () => {
    await resetDatabase(admin);
    alice = await admin.customer.create({ data: { email: 'alice@example.com', name: 'Alice' } });
    bob = await admin.customer.create({ data: { email: 'bob@example.com', name: 'Bob' } });
    const { variant } = await createProductWithVariant(admin, { stockQty: 10 });
    await seedOrderFor(alice.id, variant.id);
    await seedOrderFor(bob.id, variant.id);
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('shows no customer data when no context is set', async () => {
    const [orders, items, customers] = await asContext(null, (tx) =>
      Promise.all([tx.order.count(), tx.orderItem.count(), tx.customer.count()]),
    );

    expect({ orders, items, customers }).toEqual({ orders: 0, items: 0, customers: 0 });
  });

  it('lets a customer see only their own orders, items and profile', async () => {
    const result = await asContext({ role: 'customer', customerId: alice.id }, async (tx) => ({
      orders: await tx.order.findMany({ select: { customerId: true } }),
      items: await tx.orderItem.count(),
      customers: await tx.customer.findMany({ select: { email: true } }),
    }));

    expect(result.orders).toEqual([{ customerId: alice.id }]);
    expect(result.items).toBe(1);
    expect(result.customers).toEqual([{ email: 'alice@example.com' }]);
  });

  it('stops a customer from creating an order on someone else’s account', async () => {
    await expect(
      asContext({ role: 'customer', customerId: alice.id }, (tx) =>
        tx.order.create({
          data: {
            customerId: bob.id,
            status: 'CONFIRMED',
            paymentMethod: 'COD',
            subtotalCents: 1,
            totalCents: 1,
            customerName: 'x',
            customerPhone: '+38344000000',
            customerPhoneKey: '38344000000',
            shippingAddress: 'a',
            shippingCity: 'Prishtina',
          },
        }),
      ),
    ).rejects.toThrow(/row-level security/i);
  });

  it('lets staff see all orders', async () => {
    const count = await asContext({ role: 'staff' }, (tx) => tx.order.count());

    expect(count).toBe(2);
  });

  it('does not leak the context to the next transaction on a pooled connection', async () => {
    await asContext({ role: 'admin' }, (tx) => tx.order.count());

    const count = await asContext(null, (tx) => tx.order.count());

    expect(count).toBe(0);
  });

  it('denies the runtime role schema changes and migration history', async () => {
    await expect(prisma.$executeRawUnsafe('DROP TABLE "Order"')).rejects.toThrow(
      /must be owner|permission denied/i,
    );
    await expect(prisma.$executeRawUnsafe('CREATE TABLE hack (id int)')).rejects.toThrow(
      /permission denied/i,
    );
    await expect(prisma.$queryRawUnsafe('SELECT * FROM "_prisma_migrations"')).rejects.toThrow(
      /permission denied/i,
    );
  });
});

describe('bypassesRls', () => {
  it('tells the runtime role apart from the table owner', async () => {
    expect(await bypassesRls(prisma)).toBe(false);
    expect(await bypassesRls(admin)).toBe(true);
  });
});
