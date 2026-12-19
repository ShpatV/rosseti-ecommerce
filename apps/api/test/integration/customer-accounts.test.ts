import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import {
  createAdminPrisma,
  createProductWithVariant,
  createTestPrisma,
  resetDatabase,
} from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'a long enough password';

const register = (agent: ReturnType<typeof request.agent>, email: string, extra: object = {}) =>
  agent
    .post('/v1/auth/register')
    .send({ email, password: PASSWORD, name: 'Arta Krasniqi', ...extra });

const checkout = (agent: ReturnType<typeof request.agent>, variantId: string) =>
  agent.post('/v1/orders').send({
    items: [{ variantId, quantity: 1 }],
    paymentMethod: 'COD',
    customer: { name: 'Arta Krasniqi', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtinë' },
  });

describe('customer accounts', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });
  beforeEach(() => resetDatabase(admin));
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('registers with a hashed password and starts a separate customer session', async () => {
    const agent = request.agent(app.server);

    const res = await register(agent, ' Arta@Example.com ');

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ email: 'arta@example.com', name: 'Arta Krasniqi' });
    expect(res.body.passwordHash).toBeUndefined();
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/rks_customer=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).not.toMatch(/rks_session=/);
    const row = await admin.customer.findUniqueOrThrow({ where: { email: 'arta@example.com' } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);

    const me = await agent.get('/v1/account/me');
    expect(me.status).toBe(200);
    expect(me.body.email).toBe('arta@example.com');
  });

  it('rejects weak passwords and duplicate emails', async () => {
    expect(
      (
        await request(app.server)
          .post('/v1/auth/register')
          .send({ email: 'a@b.co', password: 'short', name: 'A' })
      ).status,
    ).toBe(400);
    await register(request.agent(app.server), 'arta@example.com');
    expect((await register(request.agent(app.server), 'ARTA@example.com')).status).toBe(409);
  });

  it('signs in, signs out, and locks after repeated wrong passwords', async () => {
    await register(request.agent(app.server), 'arta@example.com');
    const agent = request.agent(app.server);

    expect(
      (
        await agent
          .post('/v1/auth/login')
          .send({ email: 'arta@example.com', password: 'wrong password!' })
      ).status,
    ).toBe(401);
    expect(
      (await agent.post('/v1/auth/login').send({ email: 'nobody@example.com', password: PASSWORD }))
        .status,
    ).toBe(401);
    const ok = await agent
      .post('/v1/auth/login')
      .send({ email: 'ARTA@example.com', password: PASSWORD });
    expect(ok.status).toBe(200);
    expect((await agent.get('/v1/account/me')).status).toBe(200);

    expect((await agent.post('/v1/auth/logout')).status).toBe(204);
    expect((await agent.get('/v1/account/me')).status).toBe(401);

    for (let i = 0; i < 5; i++) {
      await agent
        .post('/v1/auth/login')
        .send({ email: 'arta@example.com', password: 'wrong password!' });
    }
    const locked = await agent
      .post('/v1/auth/login')
      .send({ email: 'arta@example.com', password: PASSWORD });
    expect(locked.status).toBe(423);
  });

  it('reports the session without an error for guests', async () => {
    const agent = request.agent(app.server);
    const guest = await agent.get('/v1/auth/session');
    expect(guest.status).toBe(200);
    expect(guest.body).toEqual({ customer: null });
    expect(guest.headers['cache-control']).toBe('no-store');

    await register(agent, 'arta@example.com').expect(201);
    const signedIn = await agent.get('/v1/auth/session');
    expect(signedIn.body.customer).toMatchObject({ email: 'arta@example.com' });
    expect(signedIn.body.customer.passwordHash).toBeUndefined();
  });

  it('keeps staff and customer sessions apart', async () => {
    const agent = request.agent(app.server);
    await register(agent, 'arta@example.com');

    expect((await agent.get('/v1/admin/orders')).status).toBe(401);
  });

  it('updates the profile used to prefill checkout', async () => {
    const agent = request.agent(app.server);
    await register(agent, 'arta@example.com');

    const res = await agent
      .patch('/v1/account/me')
      .send({ phone: '+383 44 123 456', address: 'Rr. Nëna Terezë 10', city: 'Prishtinë' });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ phone: '+383 44 123 456', city: 'Prishtinë' });
    expect((await agent.patch('/v1/account/me').send({ email: 'x@y.z' })).status).toBe(400);
  });

  it('links orders to the signed-in customer and shows only their own', async () => {
    const { variant } = await createProductWithVariant(prisma, { stockQty: 10 });
    const arta = request.agent(app.server);
    const besnik = request.agent(app.server);
    await register(arta, 'arta@example.com');
    await register(besnik, 'besnik@example.com');

    const mine = await checkout(arta, variant.id);
    const theirs = await checkout(besnik, variant.id);
    await checkout(request.agent(app.server), variant.id); // guest

    const list = await arta.get('/v1/account/orders');
    expect(list.status).toBe(200);
    expect(list.headers['cache-control']).toBe('no-store');
    expect(list.body.map((o: { orderNumber: string }) => o.orderNumber)).toEqual([
      mine.body.orderNumber,
    ]);

    const detail = await arta.get(`/v1/account/orders/${mine.body.id}`);
    expect(detail.status).toBe(200);
    expect(detail.body).toMatchObject({
      orderNumber: mine.body.orderNumber,
      items: [{ quantity: 1 }],
    });

    // Someone else's order is simply not found (RLS), not forbidden.
    expect((await arta.get(`/v1/account/orders/${theirs.body.id}`)).status).toBe(404);
    expect((await request(app.server).get('/v1/account/orders')).status).toBe(401);
  });

  it('filters by customer in the query too, even on a connection that bypasses RLS', async () => {
    // The owner role skips row-level security; the queries must still be scoped.
    const ownerApp = await buildTestApp(admin);
    try {
      const { variant } = await createProductWithVariant(admin, { stockQty: 10 });
      const arta = request.agent(ownerApp.server);
      const besnik = request.agent(ownerApp.server);
      await register(arta, 'arta@example.com');
      await register(besnik, 'besnik@example.com');
      const mine = await checkout(arta, variant.id);
      const theirs = await checkout(besnik, variant.id);
      await checkout(request.agent(ownerApp.server), variant.id); // guest

      const list = await arta.get('/v1/account/orders');
      expect(list.body.map((o: { id: string }) => o.id)).toEqual([mine.body.id]);
      expect((await arta.get(`/v1/account/orders/${theirs.body.id}`)).status).toBe(404);
    } finally {
      await ownerApp.close();
    }
  });
});
