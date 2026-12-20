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
const customer = {
  name: 'Arta Krasniqi',
  phone: '+38344123456',
  address: 'Rr. Nëna Terezë 10',
  city: 'Prishtinë',
};

describe('discount codes', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let staff: TestAgent;

  const createCode = async (body: object) => {
    const res = await boss.post('/v1/admin/promotions').send(body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body as { id: string; code: string };
  };
  const quote = (variantId: string, quantity: number, code?: string) =>
    request(app.server)
      .post('/v1/cart/quote')
      .send({ items: [{ variantId, quantity }], ...(code ? { code } : {}) });
  const checkout = (variantId: string, quantity: number, code?: string) =>
    request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId, quantity }],
        paymentMethod: 'COD',
        customer,
        ...(code ? { code } : {}),
      });

  beforeAll(async () => {
    // 2.00 € delivery, free from 50.00 € after discount.
    app = await buildTestApp(prisma, {
      config: testConfig({ DELIVERY_FEE_CENTS: '200', FREE_DELIVERY_FROM_CENTS: '5000' }),
    });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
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

  describe('admin', () => {
    it('lets admins create, list and pause codes; staff can only view', async () => {
      const created = await createCode({ code: ' winter20 ', type: 'PERCENT', value: 20 });
      expect(created.code).toBe('WINTER20');

      expect(
        (await staff.post('/v1/admin/promotions').send({ code: 'X', type: 'PERCENT', value: 5 }))
          .status,
      ).toBe(403);
      const list = await staff.get('/v1/admin/promotions');
      expect(list.status).toBe(200);
      expect(list.body[0]).toMatchObject({ code: 'WINTER20', active: true, redemptionCount: 0 });

      const paused = await boss
        .patch(`/v1/admin/promotions/${created.id}`)
        .send({ active: false, version: 1 });
      expect(paused.body.active).toBe(false);
      const audit = await admin.auditLog.findMany({ where: { entity: 'Promotion' } });
      expect(audit.map((a) => a.action).sort()).toEqual(['promotion.create', 'promotion.update']);
    });

    it('rejects duplicate codes and impossible values', async () => {
      await createCode({ code: 'SAVE10', type: 'FIXED', value: 1000 });

      expect(
        (
          await boss
            .post('/v1/admin/promotions')
            .send({ code: 'save10', type: 'FIXED', value: 500 })
        ).status,
      ).toBe(409);
      expect(
        (await boss.post('/v1/admin/promotions').send({ code: 'BIG', type: 'PERCENT', value: 120 }))
          .status,
      ).toBe(400);
      expect(
        (
          await boss
            .post('/v1/admin/promotions')
            .send({ code: 'has space', type: 'PERCENT', value: 5 })
        ).status,
      ).toBe(400);
      expect(
        (
          await boss.post('/v1/admin/promotions').send({
            code: 'BACKWARDS',
            type: 'PERCENT',
            value: 5,
            startsAt: '2027-02-01T00:00:00Z',
            endsAt: '2027-01-01T00:00:00Z',
          })
        ).status,
      ).toBe(400);
    });
  });

  describe('shoppers', () => {
    it('quotes a percentage discount and recomputes delivery on the discounted subtotal', async () => {
      const { variant } = await createProductWithVariant(prisma, {
        stockQty: 10,
        priceCents: 3000,
      });
      await createCode({ code: 'WINTER20', type: 'PERCENT', value: 20 });

      // 2 × 30 € = 60 €, minus 20% = 48 €: under the 50 € threshold, so delivery applies.
      const res = await quote(variant.id, 2, 'winter20');

      expect(res.body).toMatchObject({
        subtotalCents: 6000,
        discountCents: 1200,
        deliveryCents: 200,
        totalCents: 5000,
        promotion: { code: 'WINTER20', type: 'PERCENT', value: 20 },
        promotionError: null,
        freeDeliveryFromCents: 5000,
      });
    });

    it.each([
      ['unknown', {}, 'NOPE', 'NOT_FOUND'],
      ['paused', { active: false }, 'CODE', 'NOT_FOUND'],
      ['expired', { endsAt: '2020-01-01T00:00:00Z' }, 'CODE', 'EXPIRED'],
      ['not started', { startsAt: '2099-01-01T00:00:00Z' }, 'CODE', 'NOT_STARTED'],
      ['below minimum', { minSubtotalCents: 100_000 }, 'CODE', 'MIN_SUBTOTAL'],
    ])('explains a %s code without failing the quote', async (_l, extra, code, reason) => {
      const { variant } = await createProductWithVariant(prisma, {
        stockQty: 10,
        priceCents: 3000,
      });
      const promo = await createCode({ code: 'CODE', type: 'FIXED', value: 500 });
      if (Object.keys(extra).length) {
        await admin.promotion.update({ where: { id: promo.id }, data: extra });
      }

      const res = await quote(variant.id, 1, code);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({ discountCents: 0, promotion: null, promotionError: reason });
    });

    it('stores the discount on the order and counts the use', async () => {
      const { variant } = await createProductWithVariant(prisma, {
        stockQty: 10,
        priceCents: 3000,
      });
      const promo = await createCode({ code: 'TENOFF', type: 'FIXED', value: 1000 });

      const res = await checkout(variant.id, 2, 'tenoff');

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        subtotalCents: 6000,
        discountCents: 1000,
        deliveryCents: 0,
        totalCents: 5000,
      });
      const order = await admin.order.findUniqueOrThrow({ where: { id: res.body.id } });
      expect(order).toMatchObject({ promotionId: promo.id, promotionCode: 'TENOFF' });
      const after = await admin.promotion.findUniqueOrThrow({ where: { id: promo.id } });
      expect(after.redemptionCount).toBe(1);
    });

    it('refuses checkout with a code that is not valid, and sells nothing', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 10 });

      const res = await checkout(variant.id, 1, 'NOPE');

      expect(res.status).toBe(422);
      expect(res.body).toMatchObject({ code: 'PROMOTION_INVALID', reason: 'NOT_FOUND' });
      expect(await admin.order.count()).toBe(0);
      const v = await admin.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(v.stockQty).toBe(10);
    });

    it('never exceeds the usage limit, even when shoppers race for the last use', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 50 });
      const promo = await createCode({
        code: 'FIRST3',
        type: 'PERCENT',
        value: 10,
        maxRedemptions: 3,
      });

      const results = await Promise.all(
        Array.from({ length: 10 }, () => checkout(variant.id, 1, 'FIRST3')),
      );

      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(
        results.filter((r) => r.status === 422).every((r) => r.body.reason === 'USED_UP'),
      ).toBe(true);
      const after = await admin.promotion.findUniqueOrThrow({ where: { id: promo.id } });
      expect(after.redemptionCount).toBe(3);
      const v = await admin.productVariant.findUniqueOrThrow({ where: { id: variant.id } });
      expect(v.stockQty).toBe(47);
    });

    it('gives the use back when the order is cancelled', async () => {
      const { variant } = await createProductWithVariant(prisma, { stockQty: 5 });
      const promo = await createCode({
        code: 'ONCE',
        type: 'PERCENT',
        value: 10,
        maxRedemptions: 1,
      });
      const order = await checkout(variant.id, 1, 'ONCE');

      await staff.post(`/v1/admin/orders/${order.body.id}/status`).send({ status: 'CANCELLED' });

      const after = await admin.promotion.findUniqueOrThrow({ where: { id: promo.id } });
      expect(after.redemptionCount).toBe(0);
    });
  });
});
