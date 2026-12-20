import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import {
  createAdminPrisma,
  createProductWithVariant,
  createStaff,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

const customer = (name = 'Arta Krasniqi', phone = '+38344123456') => ({
  name,
  phone,
  address: 'Rr. Nëna Terezë 10',
  city: 'Prishtinë',
});

describe('admin orders and inventory', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let boss: TestAgent;
  let staff: TestAgent;

  const placeOrder = async (variantId: string, quantity = 1, who = customer()) => {
    const res = await request(app.server)
      .post('/v1/orders')
      .send({ items: [{ variantId, quantity }], paymentMethod: 'COD', customer: who });
    expect(res.status).toBe(201);
    return res.body as { id: string; orderNumber: string };
  };

  beforeAll(async () => {
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { jobs });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    jobs.jobs = [];
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('keeps orders and stock levels behind a staff session', async () => {
    for (const path of ['/v1/admin/orders', '/v1/admin/inventory']) {
      const res = await request(app.server).get(path);
      expect(res.status, path).toBe(401);
    }
  });

  it('lists orders newest first with counts per status, and searches', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 10 });
    const first = await placeOrder(variant.id, 1, customer('Arta Krasniqi', '+38344111111'));
    const second = await placeOrder(variant.id, 2, customer('Besnik Gashi', '+38349222222'));

    const all = await staff.get('/v1/admin/orders');
    expect(all.status).toBe(200);
    expect(all.headers['cache-control']).toBe('no-store');
    expect(all.body.items.map((o: { orderNumber: string }) => o.orderNumber)).toEqual([
      second.orderNumber,
      first.orderNumber,
    ]);
    expect(all.body.items[0]).toMatchObject({
      customerName: 'Besnik Gashi',
      itemCount: 2,
      status: 'CONFIRMED',
    });
    expect(all.body.counts).toMatchObject({ CONFIRMED: 2 });

    const byName = await staff.get('/v1/admin/orders').query({ q: 'besnik' });
    expect(byName.body.items).toHaveLength(1);
    const byNumber = await staff.get('/v1/admin/orders').query({ q: first.orderNumber });
    expect(byNumber.body.items.map((o: { id: string }) => o.id)).toEqual([first.id]);
    const byPhone = await staff.get('/v1/admin/orders').query({ q: '111111' });
    expect(byPhone.body.items).toHaveLength(1);
    const byStatus = await staff.get('/v1/admin/orders').query({ status: 'SHIPPED' });
    expect(byStatus.body.items).toHaveLength(0);
    const toShip = await staff.get('/v1/admin/orders').query({ group: 'open' });
    expect(toShip.body.items).toHaveLength(2);
    const bad = await staff.get('/v1/admin/orders').query({ group: 'everything' });
    expect(bad.status).toBe(400);
  });

  it('shows one order with its lines, customer and allowed next steps', async () => {
    const { product, variant } = await createProductWithVariant(prisma, { stockQty: 5 });
    const order = await placeOrder(variant.id, 2);

    const res = await staff.get(`/v1/admin/orders/${order.id}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      orderNumber: order.orderNumber,
      customerPhone: '+38344123456',
      shippingCity: 'Prishtinë',
      items: [{ productName: product.name, sku: variant.sku, quantity: 2 }],
      nextStatuses: ['SHIPPED', 'CANCELLED'],
      history: [],
    });
    expect((await staff.get('/v1/admin/orders/00000000-0000-0000-0000-000000000000')).status).toBe(
      404,
    );
  });

  it('moves an order through its lifecycle with an audit trail and a job per change', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });
    const order = await placeOrder(variant.id);
    jobs.jobs = [];

    const shipped = await staff
      .post(`/v1/admin/orders/${order.id}/status`)
      .send({ status: 'SHIPPED', note: 'Courier: Postex #123' });
    expect(shipped.status).toBe(200);
    expect(shipped.body).toMatchObject({
      status: 'SHIPPED',
      nextStatuses: ['DELIVERED', 'CANCELLED'],
    });

    const delivered = await staff
      .post(`/v1/admin/orders/${order.id}/status`)
      .send({ status: 'DELIVERED' });
    expect(delivered.body.nextStatuses).toEqual([]);
    expect(delivered.body.history.map((h: { to: string }) => h.to)).toEqual([
      'SHIPPED',
      'DELIVERED',
    ]);
    expect(delivered.body.history[0]).toMatchObject({
      from: 'CONFIRMED',
      note: 'Courier: Postex #123',
      actor: 'shop@rosseti-ks.com',
    });
    expect(jobs.jobs.map((j) => j.name)).toEqual(['order.status-changed', 'order.status-changed']);
  });

  it('refuses transitions that make no sense', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });
    const order = await placeOrder(variant.id);

    const res = await staff
      .post(`/v1/admin/orders/${order.id}/status`)
      .send({ status: 'DELIVERED' });

    expect(res.status).toBe(409);
    expect(res.body.code).toBe('INVALID_TRANSITION');
  });

  it('puts stock back when an order is cancelled, exactly once', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });
    const order = await placeOrder(variant.id, 3);

    const results = await Promise.all([
      staff.post(`/v1/admin/orders/${order.id}/status`).send({ status: 'CANCELLED' }),
      boss.post(`/v1/admin/orders/${order.id}/status`).send({ status: 'CANCELLED' }),
    ]);

    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const after = await admin.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
    expect(after.stockQty).toBe(5);
  });

  it('lists stock levels with low and sold-out filters', async () => {
    await createProductWithVariant(prisma, { stockQty: 0 });
    await createProductWithVariant(prisma, { stockQty: 2 });
    await createProductWithVariant(prisma, { stockQty: 40 });

    const all = await staff.get('/v1/admin/inventory');
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    // Lowest stock first, so problems are at the top.
    expect(all.body.items.map((v: { stockQty: number }) => v.stockQty)).toEqual([0, 2, 40]);
    expect(all.body.counts).toEqual({ all: 3, low: 1, out: 1, wanted: 0 });

    const low = await staff.get('/v1/admin/inventory').query({ filter: 'low' });
    expect(low.body.items.map((v: { stockQty: number }) => v.stockQty)).toEqual([2]);
    const out = await staff.get('/v1/admin/inventory').query({ filter: 'out' });
    expect(out.body.items[0]).toMatchObject({ stockQty: 0, productName: expect.any(String) });
  });
});
