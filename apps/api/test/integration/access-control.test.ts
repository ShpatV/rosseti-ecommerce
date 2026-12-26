import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import type TestAgent from 'supertest/lib/agent.js';
import { createAdminPrisma, createStaff, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher } from '../helpers/app.js';
import { loginAs } from '../helpers/session.js';

/**
 * Access-control matrix over EVERY registered route (OWASP A01: broken access
 * control). The route list comes from the app itself, so a new endpoint is
 * checked automatically and must be placed in one of the groups below.
 */
const prisma = createTestPrisma();
const admin = createAdminPrisma();
const PASSWORD = 'correct horse battery staple';
const UUID = '00000000-0000-0000-0000-000000000000';

/** Anyone may call these. */
const PUBLIC = new Set([
  'GET /health',
  'GET /ready',
  // Bearer METRICS_TOKEN in production (monitoring.test.ts); off without one.
  'GET /metrics',
  'POST /v1/telemetry/vitals',
  'POST /v1/telemetry/product-views',
  'GET /media/products/:file',
  'POST /v1/admin/auth/login',
  'POST /v1/admin/auth/logout',
  'POST /v1/auth/register',
  'POST /v1/auth/login',
  'POST /v1/auth/password/forgot',
  'POST /v1/auth/password/reset',
  'POST /v1/auth/logout',
  'GET /v1/auth/session',
]);

/** Staff may sign in to the admin but these are for the ADMIN role only. */
const ADMIN_ONLY = new Set([
  'DELETE /v1/admin/products/:id',
  'DELETE /v1/admin/sales',
  'POST /v1/admin/sales',
  'DELETE /v1/admin/categories/:id',
  'GET /v1/admin/staff',
  'POST /v1/admin/staff',
  'PATCH /v1/admin/staff/:id',
  'POST /v1/admin/staff/:id/password',
  'PUT /v1/admin/settings',
  'PUT /v1/admin/settings/shop',
  'GET /v1/admin/settings/alerts',
  'PUT /v1/admin/settings/alerts',
  'PUT /v1/admin/emails/look',
  'PUT /v1/admin/emails/templates/:kind/:locale',
  'DELETE /v1/admin/emails/templates/:kind/:locale',
  'POST /v1/admin/emails/test',
  'POST /v1/admin/loyalty/rewards',
  'POST /v1/admin/promotions',
  'PATCH /v1/admin/promotions/:id',
  'GET /v1/admin/reports/sales',
  'GET /v1/admin/reports/orders.csv',
  'PUT /v1/admin/settings/invoice',
  'PUT /v1/admin/assistant/settings',
  'PUT /v1/admin/custom-made/options',
  'DELETE /v1/admin/custom-made/requests/:id',
]);

const fill = (url: string) =>
  url
    .replace(':kind', 'order-confirmation')
    .replace(':locale', 'en')
    .replace(':slug', 'delivery')
    .replace(':file', 'x.jpg')
    .replace(/:\w+/g, UUID);

const call = (agent: TestAgent | ReturnType<typeof request>, method: string, url: string) => {
  const m = method.toLowerCase() as 'get' | 'post' | 'put' | 'patch' | 'delete';
  const req = (agent as TestAgent)[m](fill(url));
  return method === 'GET' || method === 'DELETE' ? req : req.send({});
};

describe('access control on every route', () => {
  let app: FastifyInstance;
  let routes: { key: string; method: string; url: string }[];
  const isAdmin = (url: string) => url.startsWith('/v1/admin/');
  const isAccount = (url: string) => url.startsWith('/v1/account/');

  beforeAll(async () => {
    app = await buildTestApp(prisma, { jobs: new RecordingPublisher() });
    routes = app.routeTable.map((r) => ({ ...r, key: `${r.method} ${r.url}` }));
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    await createStaff(admin, { email: 'shop@rosseti-ks.com', password: PASSWORD, role: 'STAFF' });
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('knows every route the API exposes', () => {
    expect(routes.length).toBeGreaterThan(80);
    for (const key of [...PUBLIC, ...ADMIN_ONLY]) {
      expect(
        routes.map((r) => r.key),
        `${key} is listed but no longer exists`,
      ).toContain(key);
    }
  });

  it('turns away anonymous callers from every admin and account route, and only those', async () => {
    const locked: string[] = [];
    for (const r of routes) {
      const res = await call(request(app.server) as never, r.method, r.url);
      if (res.status === 401) locked.push(r.key);
      else expect(res.status, `${r.key} answered ${res.status}`).not.toBe(403);
    }
    const expected = routes
      .filter((r) => (isAdmin(r.url) || isAccount(r.url)) && !PUBLIC.has(r.key))
      .map((r) => r.key);
    expect(locked.sort()).toEqual(expected.sort());
  });

  it('gives the STAFF role every admin route except the admin-only ones', async () => {
    const staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    const forbidden: string[] = [];
    for (const r of routes.filter((x) => isAdmin(x.url) && !PUBLIC.has(x.key))) {
      const res = await call(staff, r.method, r.url);
      expect(res.status, `${r.key}`).not.toBe(401);
      if (res.status === 403) forbidden.push(r.key);
    }
    expect(forbidden.sort()).toEqual([...ADMIN_ONLY].sort());
  });

  it('never lets a customer session into the admin, even replayed as the staff cookie', async () => {
    const shopper = request.agent(app.server);
    const reg = await shopper
      .post('/v1/auth/register')
      .send({ email: 'arta@example.com', password: PASSWORD, name: 'Arta' });
    expect(reg.status).toBe(201);
    const token = String(reg.headers['set-cookie'])
      .split(';')[0]!
      .replace(/^rks_customer=/, '');

    for (const r of routes.filter((x) => isAdmin(x.url) && !PUBLIC.has(x.key))) {
      expect((await call(shopper, r.method, r.url)).status, r.key).toBe(401);
      const forged = await call(request(app.server) as never, r.method, r.url).set(
        'Cookie',
        `rks_session=${token}`,
      );
      expect(forged.status, `${r.key} with a customer token`).toBe(401);
    }
  });

  it('never lets a staff session read customer accounts', async () => {
    const staff = await loginAs(app, 'shop@rosseti-ks.com', PASSWORD);
    for (const r of routes.filter((x) => isAccount(x.url))) {
      expect((await call(staff, r.method, r.url)).status, r.key).toBe(401);
    }
  });
});
