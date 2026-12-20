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

const arta = {
  name: 'Arta Krasniqi',
  phone: '+383 44 123 456',
  email: 'arta@example.com',
  address: 'Rr. 1',
  city: 'Prishtinë',
};
const besnik = { name: 'Besnik Gashi', phone: '049 555 666', address: 'Rr. 2', city: 'Pejë' };

interface Row {
  phoneKey: string;
  name: string;
  orderCount: number;
  ordersSinceReward: number;
  suggested: boolean;
  reward: { code: string; redeemed: boolean } | null;
}

describe('loyalty rewards', () => {
  let app: FastifyInstance;
  let jobs: RecordingPublisher;
  let boss: TestAgent;
  let clerk: TestAgent;
  let variantId: string;

  const order = (customer: object, extra: object = {}) =>
    request(app.server)
      .post('/v1/orders')
      .send({ items: [{ variantId, quantity: 1 }], paymentMethod: 'COD', customer, ...extra });
  const orders = async (customer: object, n: number, extra: object = {}) => {
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      const res = await order(customer, extra);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      ids.push(res.body.id);
    }
    return ids;
  };
  const list = async (query = '') => {
    const res = await boss.get(`/v1/admin/loyalty${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as { items: Row[]; total: number; suggestedCount: number; minOrders: number };
  };
  const reward = (body: object) => boss.post('/v1/admin/loyalty/rewards').send(body);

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
    clerk = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 100, priceCents: 5000 }));
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('suggests guests who bought 3+ times, matching their phone however it was typed', async () => {
    await orders(arta, 2);
    await orders({ ...arta, phone: '044123456' }, 1);
    await orders(besnik, 2);

    const res = await list();

    expect(res.minOrders).toBe(3);
    expect(res.suggestedCount).toBe(1);
    expect(res.items).toEqual([
      expect.objectContaining({
        phoneKey: '38344123456',
        name: 'Arta Krasniqi',
        email: 'arta@example.com',
        orderCount: 3,
        spentCents: 15000,
        suggested: true,
        reward: null,
      }),
    ]);
    // "all" also lists repeat buyers below the bar.
    const all = await list('?filter=all');
    expect(all.items.map((r) => [r.name, r.orderCount, r.suggested])).toEqual([
      ['Arta Krasniqi', 3, true],
      ['Besnik Gashi', 2, false],
    ]);
  });

  it('does not count cancelled orders', async () => {
    const ids = await orders(arta, 3);
    const cancel = await boss
      .post(`/v1/admin/orders/${ids[0]}/status`)
      .send({ status: 'CANCELLED' });
    expect(cancel.status).toBe(200);

    expect((await list()).items).toEqual([]);
  });

  it('follows the minimum order count from settings', async () => {
    await orders(besnik, 2);
    await boss
      .put('/v1/admin/settings')
      .send({ deliveryFeeCents: 0, freeDeliveryFromCents: 0, loyaltyMinOrders: 2 });

    const res = await list();
    expect(res.minOrders).toBe(2);
    expect(res.items.map((r) => r.name)).toEqual(['Besnik Gashi']);
  });

  it('creates a single-use personal code, emails it, and stops suggesting until 3 more orders', async () => {
    await orders(arta, 3, { locale: 'sq' });

    const res = await reward({
      phoneKey: '38344123456',
      type: 'PERCENT',
      value: 15,
      sendEmail: true,
    });

    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const code: string = res.body.code;
    expect(code).toMatch(/^ROS-[A-Z0-9]{8}$/);
    expect(res.body).toEqual(
      expect.objectContaining({
        type: 'PERCENT',
        value: 15,
        maxRedemptions: 1,
        emailQueued: true,
        message: expect.stringContaining(code),
      }),
    );
    // Message for SMS/Viber in the shopper's checkout language.
    expect(res.body.message).toMatch(/Faleminderit/);
    const endsAt = Date.parse(res.body.endsAt);
    expect(endsAt - Date.now()).toBeGreaterThan(29 * 86_400_000);
    expect(endsAt - Date.now()).toBeLessThanOrEqual(30 * 86_400_000);
    expect(jobs.jobs).toContainEqual({
      name: 'loyalty.reward',
      data: { promotionId: res.body.id },
    });
    const log = await admin.auditLog.findFirst({ where: { action: 'loyalty.reward' } });
    expect(log?.entityId).toBe(res.body.id);

    let row = (await list('?filter=all')).items[0]!;
    expect(row).toEqual(
      expect.objectContaining({
        suggested: false,
        ordersSinceReward: 0,
        reward: expect.objectContaining({ code, redeemed: false }),
      }),
    );

    // Used on the next order, then two more orders: still not suggested (needs 3 since the reward).
    expect((await order(arta, { code: code.toLowerCase() })).status).toBe(201);
    await orders(arta, 1);
    row = (await list('?filter=all')).items[0]!;
    expect(row).toEqual(
      expect.objectContaining({
        suggested: false,
        ordersSinceReward: 2,
        reward: expect.objectContaining({ redeemed: true }),
      }),
    );
    await orders(arta, 1);
    expect((await list()).items[0]).toEqual(
      expect.objectContaining({ suggested: true, ordersSinceReward: 3 }),
    );
  });

  it('only works for the phone it was made for, and only once', async () => {
    await orders(arta, 3);
    const { body } = await reward({ phoneKey: '38344123456', type: 'FIXED', value: 1000 });

    const stranger = await order(besnik, { code: body.code });
    expect(stranger.status).toBe(422);
    expect(stranger.body).toEqual(
      expect.objectContaining({ code: 'PROMOTION_INVALID', reason: 'NOT_ELIGIBLE' }),
    );
    // Quote with the stranger's phone also says so; without a phone it defers to checkout.
    const q = await request(app.server)
      .post('/v1/cart/quote')
      .send({ items: [{ variantId, quantity: 1 }], code: body.code, phone: besnik.phone });
    expect(q.body.promotionError).toBe('NOT_ELIGIBLE');

    const mine = await order(arta, { code: body.code });
    expect(mine.status).toBe(201);
    expect(mine.body.discountCents).toBe(1000);
    expect((await order(arta, { code: body.code })).body.reason).toBe('USED_UP');
  });

  it('does not queue an email when the customer has none', async () => {
    await orders(besnik, 3);
    const res = await reward({
      phoneKey: '38349555666',
      type: 'PERCENT',
      value: 10,
      sendEmail: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.emailQueued).toBe(false);
    expect(res.body.message).toMatch(/Thank you/);
    expect(jobs.jobs.filter((j) => j.name === 'loyalty.reward')).toEqual([]);
  });

  it('refuses rewards for unknown phones and bad values, and is admin-only to create', async () => {
    await orders(arta, 3);
    expect((await reward({ phoneKey: '38340000000', type: 'PERCENT', value: 10 })).status).toBe(
      404,
    );
    for (const body of [
      { phoneKey: '38344123456', type: 'PERCENT', value: 101 },
      { phoneKey: '38344123456', type: 'FIXED', value: 0 },
      { phoneKey: '38344123456', type: 'PERCENT', value: 10, validDays: 0 },
      { phoneKey: 'abc', type: 'PERCENT', value: 10 },
      { phoneKey: '38344123456', type: 'PERCENT', value: 10, extra: 1 },
    ]) {
      expect((await reward(body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await clerk.get('/v1/admin/loyalty')).status).toBe(200);
    expect(
      (
        await clerk
          .post('/v1/admin/loyalty/rewards')
          .send({ phoneKey: '38344123456', type: 'PERCENT', value: 10 })
      ).status,
    ).toBe(403);
    expect((await request(app.server).get('/v1/admin/loyalty')).status).toBe(401);
  });
});
