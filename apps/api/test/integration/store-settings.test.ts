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
import { buildTestApp, testConfig } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('store settings (delivery fee)', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let clerk: TestAgent;

  beforeAll(async () => {
    // Env values are only the defaults until an admin saves settings.
    app = await buildTestApp(prisma, {
      config: testConfig({ DELIVERY_FEE_CENTS: '200', FREE_DELIVERY_FROM_CENTS: '5000' }),
    });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
    boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const quote = (variantId: string, quantity = 1) =>
    request(app.server)
      .post('/v1/cart/quote')
      .send({ items: [{ variantId, quantity }] });

  it('serves the env defaults publicly, CDN-cacheable', async () => {
    const res = await request(app.server).get('/v1/settings/delivery');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ feeCents: 200, freeFromCents: 5000 });
    expect(res.headers['cache-control']).toContain('s-maxage=60');
  });

  it('lets an admin change the fee; bag and checkout use it right away, and it is audited', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5, priceCents: 3000 });

    const saved = await boss
      .put('/v1/admin/settings')
      .send({ deliveryFeeCents: 350, freeDeliveryFromCents: 10000 });

    expect(saved.status).toBe(200);
    expect(saved.body).toEqual(
      expect.objectContaining({ deliveryFeeCents: 350, freeDeliveryFromCents: 10000 }),
    );
    expect((await boss.get('/v1/admin/settings')).body).toEqual(
      expect.objectContaining({ deliveryFeeCents: 350, freeDeliveryFromCents: 10000 }),
    );
    expect((await request(app.server).get('/v1/settings/delivery')).body).toEqual({
      feeCents: 350,
      freeFromCents: 10000,
    });
    // 60.00 € was free under the env default (50 €); now it pays 3.50 €.
    const q = await quote(variant.id, 2);
    expect(q.body).toEqual(
      expect.objectContaining({
        deliveryCents: 350,
        totalCents: 6350,
        freeDeliveryFromCents: 10000,
      }),
    );

    const order = await request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId: variant.id, quantity: 2 }],
        paymentMethod: 'COD',
        customer: { name: 'Arta K', phone: '+38344123456', address: 'Rr. A 1', city: 'Prishtina' },
      });
    expect(order.status).toBe(201);
    expect(order.body).toEqual(expect.objectContaining({ deliveryCents: 350, totalCents: 6350 }));

    const log = await admin.auditLog.findMany({ where: { action: 'settings.update' } });
    expect(log).toHaveLength(1);
    expect(log[0]!.data).toEqual({
      before: { deliveryFeeCents: 200, freeDeliveryFromCents: 5000 },
      after: { deliveryFeeCents: 350, freeDeliveryFromCents: 10000 },
    });
  });

  it('allows free delivery for everyone (fee 0) and no threshold (0)', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 5, priceCents: 1000 });

    await boss.put('/v1/admin/settings').send({ deliveryFeeCents: 0, freeDeliveryFromCents: 0 });

    expect((await quote(variant.id)).body.deliveryCents).toBe(0);
  });

  it('lets staff read but only admins change settings', async () => {
    expect((await clerk.get('/v1/admin/settings')).status).toBe(200);
    const res = await clerk
      .put('/v1/admin/settings')
      .send({ deliveryFeeCents: 0, freeDeliveryFromCents: 0 });
    expect(res.status).toBe(403);
    expect((await request(app.server).get('/v1/admin/settings')).status).toBe(401);
  });

  it('rejects negative, fractional, oversized and unknown values', async () => {
    for (const body of [
      { deliveryFeeCents: -1, freeDeliveryFromCents: 0 },
      { deliveryFeeCents: 2.5, freeDeliveryFromCents: 0 },
      { deliveryFeeCents: 100_01, freeDeliveryFromCents: 0 },
      { deliveryFeeCents: 200, freeDeliveryFromCents: 10_000_001 },
      { deliveryFeeCents: 200, freeDeliveryFromCents: 0, extra: true },
      { deliveryFeeCents: 200 },
    ]) {
      const res = await boss.put('/v1/admin/settings').send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
    }
  });

  describe('checkout and stock options', () => {
    const checkout = (variantId: string, paymentMethod: string) =>
      request(app.server)
        .post('/v1/orders')
        .send({
          items: [{ variantId, quantity: 1 }],
          paymentMethod,
          customer: {
            name: 'Arta K',
            phone: '+38344123456',
            address: 'Rr. A 1',
            city: 'Prishtina',
          },
        });
    const save = (extra: object) =>
      boss
        .put('/v1/admin/settings')
        .send({ deliveryFeeCents: 200, freeDeliveryFromCents: 5000, ...extra });

    it('offers both payment methods by default, publicly', async () => {
      const res = await request(app.server).get('/v1/settings/checkout');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        feeCents: 200,
        freeFromCents: 5000,
        paymentMethods: ['COD', 'CARD_POS'],
        deliveryDays: null,
      });
      expect(res.headers['cache-control']).toContain('s-maxage=60');
    });

    it('lets the admin switch card on delivery off, and checkout then refuses it', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 5, priceCents: 3000 });
      expect((await save({ cardOnDeliveryEnabled: false })).status).toBe(200);

      expect((await request(app.server).get('/v1/settings/checkout')).body.paymentMethods).toEqual([
        'COD',
      ]);
      const refused = await checkout(variant.id, 'CARD_POS');
      expect(refused.status).toBe(422);
      expect(refused.body.code).toBe('PAYMENT_METHOD_UNAVAILABLE');
      expect((await checkout(variant.id, 'COD')).status).toBe(201);
      // Refused before any stock was reserved.
      expect(
        (await admin.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stockQty,
      ).toBe(4);
    });

    it('never allows switching every payment method off', async () => {
      const res = await save({ codEnabled: false, cardOnDeliveryEnabled: false });
      expect(res.status).toBe(400);
    });

    it('uses the low-stock level from settings for shoppers and the inventory list', async () => {
      const { product, variant } = await createProductWithVariant(prisma, {
        stockQty: 5,
        priceCents: 3000,
      });
      const lowOnPage = async () =>
        (await request(app.server).get(`/v1/products/${product.slug}`)).body.variants[0].lowStock;
      expect(await lowOnPage()).toBe(false);

      await save({ lowStockThreshold: 5 });

      expect(await lowOnPage()).toBe(true);
      const quote = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId: variant.id, quantity: 1 }] });
      expect(quote.body.lines[0].lowStock).toBe(true);
      const inv = await clerk.get('/v1/admin/inventory?filter=low');
      expect(inv.body.items.map((r: { id: string }) => r.id)).toContain(variant.id);
      expect((await save({ lowStockThreshold: 0 })).status).toBe(400);
    });
  });
});
