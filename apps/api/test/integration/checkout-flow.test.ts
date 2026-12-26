import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, testConfig } from '../helpers/app.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

const customer = {
  name: 'Arta Krasniqi',
  phone: '+38344123456',
  address: 'Rr. Nëna Terezë 10',
  city: 'Prishtina',
};

describe('bag quote and checkout totals', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    // Delivery costs 2.00 €, free from 50.00 €.
    app = await buildTestApp(prisma, {
      config: testConfig({ DELIVERY_FEE_CENTS: '200', FREE_DELIVERY_FROM_CENTS: '5000' }),
    });
  });
  beforeEach(() => resetDatabase(admin));
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  describe('POST /v1/cart/quote', () => {
    it('re-prices the bag from the database with delivery, without exposing stock', async () => {
      const { product, variant } = await createProductWithVariant(prisma, {
        stockQty: 2,
        priceCents: 2000,
        size: 'L',
        color: 'Navy',
      });

      const res = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId: variant.id, quantity: 1 }] });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        lines: [
          {
            variantId: variant.id,
            slug: product.slug,
            name: product.name,
            nameSq: null,
            size: 'L',
            color: 'Navy',
            imageUrl: null,
            quantity: 1,
            unitPriceCents: 2000,
            wasUnitPriceCents: null,
            available: true,
            lowStock: true,
          },
        ],
        unavailable: [],
        subtotalCents: 2000,
        discountCents: 0,
        deliveryCents: 200,
        totalCents: 2200,
        promotion: null,
        promotionError: null,
        freeDeliveryFromCents: 5000,
      });
      expect(JSON.stringify(res.body)).not.toMatch(/stockQty/);
    });

    it('gives free delivery from the threshold', async () => {
      const { variant } = await createProductWithVariant(prisma, {
        stockQty: 10,
        priceCents: 2500,
      });

      const res = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId: variant.id, quantity: 2 }] });

      expect(res.body).toMatchObject({ subtotalCents: 5000, deliveryCents: 0, totalCents: 5000 });
    });

    it('lists variants that are gone or no longer for sale', async () => {
      const { product, variant } = await createProductWithVariant(prisma, { stockQty: 5 });
      await admin.product.update({ where: { id: product.id }, data: { status: 'ARCHIVED' } });
      const ghost = randomUUID();

      const res = await request(app.server)
        .post('/v1/cart/quote')
        .send({
          items: [
            { variantId: variant.id, quantity: 1 },
            { variantId: ghost, quantity: 1 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.lines).toEqual([]);
      expect(res.body.unavailable.sort()).toEqual([variant.id, ghost].sort());
      expect(res.body.totalCents).toBe(0);
    });

    it('marks sold-out lines as unavailable but keeps them in the quote', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 0 });

      const res = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId: variant.id, quantity: 1 }] });

      expect(res.body.lines[0]).toMatchObject({ available: false, lowStock: false });
      expect(res.body.subtotalCents).toBe(0);
    });

    it('validates input strictly', async () => {
      const res = await request(app.server)
        .post('/v1/cart/quote')
        .send({ items: [{ variantId: randomUUID(), quantity: 1, priceCents: 1 }] });

      expect(res.status).toBe(400);
    });
  });

  describe('POST /v1/orders', () => {
    it('charges delivery and snapshots what was bought', async () => {
      const { product, variant } = await createProductWithVariant(prisma, {
        stockQty: 5,
        priceCents: 1500,
        size: 'M',
        color: 'Black',
      });

      const res = await request(app.server)
        .post('/v1/orders')
        .send({
          items: [{ variantId: variant.id, quantity: 2 }],
          paymentMethod: 'CARD_POS',
          customer,
        });

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        status: 'PENDING_PAYMENT',
        subtotalCents: 3000,
        deliveryCents: 200,
        discountCents: 0,
        totalCents: 3200,
      });
      const item = await admin.orderItem.findFirstOrThrow({ where: { orderId: res.body.id } });
      expect(item).toMatchObject({
        productName: product.name,
        sku: variant.sku,
        size: 'M',
        color: 'Black',
        unitPriceCents: 1500,
      });
    });

    it('is idempotent: a retried submit returns the same order and reserves stock once', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });
      const body = {
        idempotencyKey: randomUUID(),
        items: [{ variantId: variant.id, quantity: 1 }],
        paymentMethod: 'COD',
        customer,
      };

      const [a, b] = await Promise.all([
        request(app.server).post('/v1/orders').send(body),
        request(app.server).post('/v1/orders').send(body),
      ]);
      const c = await request(app.server).post('/v1/orders').send(body);

      expect([a.status, b.status, c.status].every((s) => s === 200 || s === 201)).toBe(true);
      expect(new Set([a.body.orderNumber, b.body.orderNumber, c.body.orderNumber]).size).toBe(1);
      expect(await admin.order.count()).toBe(1);
      const after = await admin.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(after.stockQty).toBe(4);
    });
  });
});
