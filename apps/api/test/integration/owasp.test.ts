import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createStaff,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

/**
 * OWASP Top 10 checks that are not covered elsewhere (access control lives in
 * access-control.test.ts, RLS in rls.test.ts, headers/CORS/JWT in
 * security.test.ts).
 */
const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';

describe('OWASP checks', () => {
  let app: FastifyInstance;
  let variantId: string;
  const api = () => request(app.server);

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    ({
      variant: { id: variantId },
    } = await createProductWithVariant(admin, { stockQty: 5, priceCents: 24900 }));
    await createStaff(admin, { email: 'boss@rosseti-ks.com', password: PASSWORD, role: 'ADMIN' });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  describe('A03 injection', () => {
    it.each([
      `' OR 1=1 --`,
      `"; DROP TABLE "Product"; --`,
      `%' UNION SELECT * FROM "StaffUser" --`,
      `\\`,
    ])('treats %s in search as plain text', async (q) => {
      const res = await api().get('/v1/products').query({ q });
      expect(res.status).toBe(200);
      expect(res.body.items).toEqual([]);
      const boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
      const adminRes = await boss.get('/v1/admin/products').query({ q });
      expect(adminRes.status).toBe(200);
      expect(adminRes.body.total).toBe(0);
    });

    it('still has every table afterwards', async () => {
      await api().get('/v1/products').query({ q: `"; DROP TABLE "Product"; --` });
      expect(await admin.product.count()).toBe(1);
    });

    it('does not reflect markup from a bad slug back in an HTML response', async () => {
      const res = await api().get('/v1/products/%3Cscript%3Ealert(1)%3C%2Fscript%3E');
      expect([400, 404]).toContain(res.status);
      expect(res.headers['content-type']).toMatch(/application\/json/);
    });
  });

  describe('mass assignment and tampering', () => {
    it('ignores no extra field: prices, totals and status cannot be sent with an order', async () => {
      const base = {
        items: [{ variantId, quantity: 1 }],
        paymentMethod: 'COD',
        customer: { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' },
      };
      for (const extra of [
        { totalCents: 1 },
        { status: 'DELIVERED' },
        { items: [{ variantId, quantity: 1, priceCents: 1 }] },
        { discountCents: 24900 },
      ]) {
        const res = await api()
          .post('/v1/orders')
          .send({ ...base, ...extra });
        expect(res.status, JSON.stringify(extra)).toBe(400);
      }
      const ok = await api().post('/v1/orders').send(base);
      expect(ok.status).toBe(201);
      expect(ok.body.totalCents).toBeGreaterThanOrEqual(24900);
    });

    it('refuses role or session fields on sign-up and profile edits', async () => {
      const reg = await api()
        .post('/v1/auth/register')
        .send({ email: 'arta@example.com', password: PASSWORD, name: 'Arta', role: 'ADMIN' });
      expect(reg.status).toBe(400);
      const shopper = request.agent(app.server);
      await shopper
        .post('/v1/auth/register')
        .send({ email: 'arta@example.com', password: PASSWORD, name: 'Arta' });
      for (const extra of [{ role: 'ADMIN' }, { sessionVersion: 0 }, { email: 'x@y.co' }]) {
        expect((await shopper.patch('/v1/account/me').send(extra)).status).toBe(400);
      }
    });

    it('does not let staff set stock directly through a product edit', async () => {
      const boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
      const product = await admin.product.findFirstOrThrow();
      const res = await boss
        .patch(`/v1/admin/products/${product.id}`)
        .send({ version: 1, name: 'X', stockQty: 9999 });
      expect(res.status).toBe(400);
    });

    it('rejects quantities that are negative, zero, fractional or huge', async () => {
      for (const quantity of [-1, 0, 1.5, 1_000_000]) {
        const res = await api()
          .post('/v1/cart/quote')
          .send({ items: [{ variantId, quantity }] });
        expect(res.status, String(quantity)).toBe(400);
      }
    });
  });

  describe('A04/A05 input handling', () => {
    it('refuses prototype-pollution payloads', async () => {
      const res = await api()
        .post('/v1/auth/login')
        .set('content-type', 'application/json')
        .send('{"__proto__":{"isAdmin":true},"email":"a@b.co","password":"x"}');
      expect(res.status).toBe(400);
      expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    });

    it('refuses bodies over the size limit', async () => {
      const res = await api()
        .post('/v1/cart/quote')
        .send({ items: [{ variantId, quantity: 1 }], pad: 'x'.repeat(200 * 1024) });
      expect(res.status).toBe(413);
    });

    it('refuses malformed JSON without a stack trace', async () => {
      const res = await api()
        .post('/v1/cart/quote')
        .set('content-type', 'application/json')
        .send('{"items": [');
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toMatch(/at .*\.(js|ts):\d+/);
    });
  });

  describe('A07 authentication', () => {
    it('answers the same for an unknown staff email and a wrong password', async () => {
      const unknown = await api()
        .post('/v1/admin/auth/login')
        .send({ email: 'nobody@rosseti-ks.com', password: PASSWORD });
      const wrong = await api()
        .post('/v1/admin/auth/login')
        .send({ email: 'boss@rosseti-ks.com', password: 'wrong password!!' });
      expect(unknown.status).toBe(401);
      expect(wrong.status).toBe(401);
      expect(unknown.body).toEqual(wrong.body);
    });

    it('answers the same for an unknown customer email and a wrong password', async () => {
      await api()
        .post('/v1/auth/register')
        .send({ email: 'arta@example.com', password: PASSWORD, name: 'Arta' });
      const unknown = await api()
        .post('/v1/auth/login')
        .send({ email: 'nobody@example.com', password: PASSWORD });
      const wrong = await api()
        .post('/v1/auth/login')
        .send({ email: 'arta@example.com', password: 'wrong password!!' });
      expect(unknown.status).toBe(401);
      expect(wrong.body).toEqual(unknown.body);
    });

    it('never returns password hashes', async () => {
      const reg = await api()
        .post('/v1/auth/register')
        .send({ email: 'arta@example.com', password: PASSWORD, name: 'Arta' });
      const boss = await loginAs(app, 'boss@rosseti-ks.com', PASSWORD);
      const bodies = [
        reg.body,
        (await boss.get('/v1/admin/auth/me')).body,
        (await boss.get('/v1/admin/staff')).body,
        (await boss.get('/v1/admin/customers')).body,
      ];
      expect(JSON.stringify(bodies)).not.toMatch(/passwordHash|\$argon2/);
    });
  });
});
