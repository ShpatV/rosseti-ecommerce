import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PgBoss } from 'pg-boss';
import { PgBossPublisher, JOBS } from '../../src/jobs/queue.js';
import { OrderService } from '../../src/modules/orders/orders.service.js';
import { InventoryRepository } from '../../src/modules/inventory/inventory.repository.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { TEST_APP_DATABASE_URL } from '../helpers/test-env.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

const customer = { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtina' };

const jobCount = async () => {
  const rows = await admin.$queryRawUnsafe<{ n: number }[]>(
    `SELECT count(*)::int AS n FROM pgboss.job WHERE name = $1`,
    JOBS.orderCreated,
  );
  return rows[0]?.n ?? 0;
};

describe('fulfillment jobs are written in the same transaction as the order (pg-boss)', () => {
  let boss: PgBoss;
  let service: OrderService;

  beforeAll(async () => {
    // Runtime role, no migrations: exactly how the API runs in production.
    boss = new PgBoss({
      connectionString: TEST_APP_DATABASE_URL,
      schema: 'pgboss',
      migrate: false,
      createSchema: false,
      supervise: false,
      schedule: false,
    });
    await boss.start();
    await boss.createQueue(JOBS.orderCreated);
    service = new OrderService(prisma, new InventoryRepository(), new PgBossPublisher(boss));
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await admin.$executeRawUnsafe(`DELETE FROM pgboss.job WHERE name = '${JOBS.orderCreated}'`);
  });
  afterAll(async () => {
    await boss.stop({ graceful: false });
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('enqueues exactly one job when the order commits', async () => {
    const { variant } = await createProductWithVariant(admin, { stockQty: 1 });

    const order = await service.checkout({
      items: [{ variantId: variant.id, quantity: 1 }],
      paymentMethod: 'COD',
      customer,
    });

    expect(await jobCount()).toBe(1);
    const rows = await admin.$queryRawUnsafe<{ data: { orderId: string } }[]>(
      `SELECT data FROM pgboss.job WHERE name = $1`,
      JOBS.orderCreated,
    );
    expect(rows[0]?.data.orderId).toBe(order.id);
  });

  it('enqueues nothing when checkout fails', async () => {
    const { variant } = await createProductWithVariant(admin, { stockQty: 0 });

    await expect(
      service.checkout({
        items: [{ variantId: variant.id, quantity: 1 }],
        paymentMethod: 'COD',
        customer,
      }),
    ).rejects.toThrow();

    expect(await jobCount()).toBe(0);
  });
});
