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
const STAFF_PASSWORD = 'correct horse battery staple';
const PASSWORD = 'a long enough password';

describe('admin customers', () => {
  let app: FastifyInstance;
  let staff: TestAgent;
  let variantId: string;

  const shopper = async (name: string, email: string, phone: string) => {
    const agent = request.agent(app.server);
    await agent
      .post('/v1/auth/register')
      .send({ name, email, password: PASSWORD, phone })
      .expect(201);
    return agent;
  };
  const order = async (agent: TestAgent, quantity = 1) => {
    const res = await agent.post('/v1/orders').send({
      items: [{ variantId, quantity }],
      paymentMethod: 'COD',
      customer: { name: 'X', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' },
    });
    expect(res.status).toBe(201);
    return res.body as { id: string; orderNumber: string; totalCents: number };
  };

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, {
      email: 'shop@rosseti-ks.com',
      password: STAFF_PASSWORD,
      role: 'STAFF',
    });
    staff = await loginAs(app, 'shop@rosseti-ks.com', STAFF_PASSWORD);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, {
      stockQty: 50,
      priceCents: 10_000,
    }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('is staff-only and never cached', async () => {
    expect((await request(app.server).get('/v1/admin/customers')).status).toBe(401);
    const arta = await shopper('Arta Krasniqi', 'arta@example.com', '+383 44 111 222');
    expect((await arta.get('/v1/admin/customers')).status).toBe(401);
    const res = await staff.get('/v1/admin/customers');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('lists customers with orders and spend, newest first, without secrets', async () => {
    const arta = await shopper('Arta Krasniqi', 'arta@example.com', '+383 44 111 222');
    const besnik = await shopper('Besnik Gashi', 'besnik@example.com', '+383 49 333 444');
    await order(arta, 2);
    const cancelled = await order(arta);
    await staff
      .post(`/v1/admin/orders/${cancelled.id}/status`)
      .send({ status: 'CANCELLED' })
      .expect(200);
    void besnik;

    const res = await staff.get('/v1/admin/customers');
    expect(res.body).toMatchObject({ total: 2, page: 1, totalPages: 1 });
    expect(res.body.items.map((c: { email: string }) => c.email)).toEqual([
      'besnik@example.com',
      'arta@example.com',
    ]);
    const a = res.body.items[1];
    expect(a).toMatchObject({ name: 'Arta Krasniqi', orderCount: 2, spentCents: 20_000 });
    expect(a.lastOrderAt).toBeTruthy();
    expect(res.body.items[0]).toMatchObject({ orderCount: 0, spentCents: 0, lastOrderAt: null });
    for (const key of ['passwordHash', 'failedLogins', 'lockedUntil']) {
      expect(a[key]).toBeUndefined();
    }
  });

  it('searches by name, email or phone digits and sorts by spend', async () => {
    const arta = await shopper('Arta Krasniqi', 'arta@example.com', '+383 44 111 222');
    await shopper('Besnik Gashi', 'besnik@example.com', '+383 49 333 444');
    await order(arta, 3);

    const find = async (q: string) =>
      (await staff.get('/v1/admin/customers').query({ q })).body.items.map(
        (c: { name: string }) => c.name,
      );
    expect(await find('gashi')).toEqual(['Besnik Gashi']);
    expect(await find('ARTA@')).toEqual(['Arta Krasniqi']);
    expect(await find('049 333')).toEqual(['Besnik Gashi']);

    const bySpend = await staff.get('/v1/admin/customers').query({ sort: 'spend' });
    expect(bySpend.body.items[0].name).toBe('Arta Krasniqi');
    expect((await staff.get('/v1/admin/customers').query({ sort: 'x' })).status).toBe(400);
    expect((await staff.get('/v1/admin/customers').query({ evil: 1 })).status).toBe(400);
  });

  it('shows one customer with their orders', async () => {
    const arta = await shopper('Arta Krasniqi', 'arta@example.com', '+383 44 111 222');
    const first = await order(arta);
    const second = await order(arta, 2);
    const { id } = (await staff.get('/v1/admin/customers')).body.items[0];

    const res = await staff.get(`/v1/admin/customers/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      email: 'arta@example.com',
      hasAccount: true,
      orderCount: 2,
      spentCents: 30_000,
      averageOrderCents: 15_000,
    });
    expect(res.body.orders.map((o: { orderNumber: string }) => o.orderNumber)).toEqual([
      second.orderNumber,
      first.orderNumber,
    ]);
    expect(res.body.passwordHash).toBeUndefined();
    expect(res.body.lastLoginAt).toBeTruthy(); // creating an account signs you in
    expect(
      (await staff.get('/v1/admin/customers/7f1c3a52-6a3a-4c3e-9d1a-0b1b2c3d4e5f')).status,
    ).toBe(404);
  });
});
