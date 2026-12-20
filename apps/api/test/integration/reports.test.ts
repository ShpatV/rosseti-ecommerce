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
import { buildTestApp } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

/** Inserts an order directly with a chosen timestamp (owner client, bypasses RLS). */
async function orderAt(
  createdAt: string,
  opts: {
    variantId: string;
    productName: string;
    quantity: number;
    unitPriceCents: number;
    status?: 'CONFIRMED' | 'DELIVERED' | 'CANCELLED' | 'SHIPPED';
    paymentMethod?: 'COD' | 'CARD_POS';
    city?: string;
    discountCents?: number;
  },
) {
  const subtotal = opts.quantity * opts.unitPriceCents;
  const discount = opts.discountCents ?? 0;
  return admin.order.create({
    data: {
      createdAt: new Date(createdAt),
      status: opts.status ?? 'DELIVERED',
      paymentMethod: opts.paymentMethod ?? 'COD',
      subtotalCents: subtotal,
      discountCents: discount,
      deliveryCents: 0,
      totalCents: subtotal - discount,
      customerName: 'Test',
      customerPhone: '+38344000000',
      customerPhoneKey: '38344000000',
      shippingAddress: 'Rr. 1',
      shippingCity: opts.city ?? 'Prishtinë',
      items: {
        create: [
          {
            variantId: opts.variantId,
            quantity: opts.quantity,
            unitPriceCents: opts.unitPriceCents,
            productName: opts.productName,
            sku: 'SKU',
            size: 'M',
            color: 'Navy',
          },
        ],
      },
    },
  });
}

describe('dashboard and sales reports', () => {
  let app: FastifyInstance;
  let boss: TestAgent;
  let staff: TestAgent;

  beforeAll(async () => {
    app = await buildTestApp(prisma);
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

  it('keeps revenue to admins; staff get the operational numbers', async () => {
    expect((await request(app.server).get('/v1/admin/reports/operations')).status).toBe(401);
    expect(
      (await staff.get('/v1/admin/reports/sales').query({ from: '2026-12-01', to: '2026-12-07' }))
        .status,
    ).toBe(403);
    expect((await staff.get('/v1/admin/reports/operations')).status).toBe(200);
  });

  it('summarises a period in shop time, excluding cancelled orders, with the previous period', async () => {
    const suit = await createProductWithVariant(prisma, { stockQty: 10 });
    const shoe = await createProductWithVariant(prisma, { stockQty: 10 });
    const base = { variantId: suit.variant.id, productName: 'Navy Suit' };
    // 23:30 UTC on 30 Nov is 00:30 on 1 Dec in Prishtina: belongs to December.
    await orderAt('2026-11-30T23:30:00Z', { ...base, quantity: 1, unitPriceCents: 20000 });
    await orderAt('2026-12-02T10:00:00Z', {
      ...base,
      quantity: 2,
      unitPriceCents: 20000,
      paymentMethod: 'CARD_POS',
      city: 'Prizren',
      discountCents: 4000,
    });
    await orderAt('2026-12-02T12:00:00Z', {
      variantId: shoe.variant.id,
      productName: 'Loafer',
      quantity: 1,
      unitPriceCents: 9000,
    });
    await orderAt('2026-12-03T09:00:00Z', {
      ...base,
      quantity: 5,
      unitPriceCents: 20000,
      status: 'CANCELLED',
    });
    // Previous period (24-30 Nov, shop time).
    await orderAt('2026-11-25T10:00:00Z', { ...base, quantity: 1, unitPriceCents: 10000 });

    const res = await boss
      .get('/v1/admin/reports/sales')
      .query({ from: '2026-12-01', to: '2026-12-07' });

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.totals).toEqual({
      revenueCents: 20000 + 36000 + 9000,
      orders: 3,
      averageOrderCents: 21667,
      units: 4,
      discountCents: 4000,
      cancelledOrders: 1,
    });
    expect(res.body.previous).toEqual({ revenueCents: 10000, orders: 1 });
    expect(res.body.daily).toHaveLength(7);
    expect(res.body.daily[0]).toEqual({ date: '2026-12-01', revenueCents: 20000, orders: 1 });
    expect(res.body.daily[1]).toEqual({ date: '2026-12-02', revenueCents: 45000, orders: 2 });
    expect(res.body.daily[6]).toEqual({ date: '2026-12-07', revenueCents: 0, orders: 0 });
    expect(res.body.topProducts[0]).toMatchObject({
      name: 'Navy Suit',
      units: 3,
      revenueCents: 60000,
    });
    expect(res.body.topProducts[1]).toMatchObject({ name: 'Loafer', units: 1, revenueCents: 9000 });
    expect(res.body.byPayment).toEqual(
      expect.arrayContaining([
        { method: 'COD', orders: 2, revenueCents: 29000 },
        { method: 'CARD_POS', orders: 1, revenueCents: 36000 },
      ]),
    );
    expect(res.body.byCity[0]).toEqual({ city: 'Prizren', orders: 1, revenueCents: 36000 });
  });

  it('validates the date range', async () => {
    for (const query of [
      { from: '2026-12-07', to: '2026-12-01' },
      { from: '2025-01-01', to: '2026-12-31' },
      { from: 'yesterday', to: '2026-12-01' },
    ]) {
      expect(
        (await boss.get('/v1/admin/reports/sales').query(query)).status,
        JSON.stringify(query),
      ).toBe(400);
    }
  });

  it('exports the period as CSV for accounting', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 10 });
    await orderAt('2026-12-02T10:00:00Z', {
      variantId: variant.id,
      productName: 'Navy Suit',
      quantity: 1,
      unitPriceCents: 20000,
      city: '=HYPERLINK("x")',
    });

    const res = await boss
      .get('/v1/admin/reports/orders.csv')
      .query({ from: '2026-12-01', to: '2026-12-07' });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toContain(
      'rosseti-orders-2026-12-01-2026-12-07.csv',
    );
    const lines = res.text.trim().split('\n');
    expect(lines[0]).toBe(
      'order,date,status,payment,city,items,subtotal,discount,delivery,total,code',
    );
    expect(lines[1]).toMatch(/^RKS-10001,2026-12-02 11:00,DELIVERED,COD,/);
    // Formula injection is neutralised for spreadsheet apps.
    expect(lines[1]).toContain(`"'=HYPERLINK(""x"")"`);
    expect(lines[1]).toMatch(/,200\.00,0\.00,0\.00,200\.00,$/);
  });

  it('gives staff what needs doing today', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 2 });
    await createProductWithVariant(prisma, { stockQty: 0 });
    await request(app.server)
      .post('/v1/orders')
      .send({
        items: [{ variantId: variant.id, quantity: 1 }],
        paymentMethod: 'COD',
        customer: { name: 'A', phone: '+38344123456', address: 'x', city: 'Prishtinë' },
      });

    const res = await staff.get('/v1/admin/reports/operations');

    expect(res.body).toEqual({ toShip: 1, shipped: 0, ordersToday: 1, lowStock: 1, outOfStock: 1 });
  });
});
