import { afterAll, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createTestPrisma } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher, testConfig } from '../helpers/app.js';
import { buildApp } from '../../src/app.js';
import { AUTH_COOKIE } from '../../src/plugins/auth.js';

const prisma = createTestPrisma();

describe('security baseline', () => {
  let app: FastifyInstance | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => prisma.$disconnect());

  it('sets hardened HTTP headers and hides the framework', async () => {
    app = await buildTestApp(prisma);

    const res = await request(app.server).get('/health');

    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBeDefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('rate limits clients that exceed the limit', async () => {
    app = await buildTestApp(prisma, { config: testConfig({ RATE_LIMIT_MAX: '3' }) });

    const statuses: number[] = [];
    for (let i = 0; i < 5; i++) statuses.push((await request(app.server).get('/health')).status);

    expect(statuses.slice(0, 3)).toEqual([200, 200, 200]);
    expect(statuses[3]).toBe(429);
  });

  it('lets the storefront server read the catalog past the per-IP limit with its token', async () => {
    const token = 'internal-token-0123456789abcdef0123456789';
    app = await buildTestApp(prisma, {
      config: testConfig({
        RATE_LIMIT_MAX: '2',
        LOGIN_RATE_LIMIT_MAX: '1',
        INTERNAL_API_TOKEN: token,
      }),
    });

    const trusted: number[] = [];
    for (let i = 0; i < 4; i++) {
      trusted.push(
        (await request(app.server).get('/health').set('x-internal-token', token)).status,
      );
    }
    expect(trusted).toEqual([200, 200, 200, 200]);

    // A wrong token, or a write, still counts against the limit.
    const forged: number[] = [];
    for (let i = 0; i < 3; i++) {
      forged.push(
        (await request(app.server).get('/health').set('x-internal-token', 'nope')).status,
      );
    }
    expect(forged[2]).toBe(429);
    const server = app.server;
    const login = () =>
      request(server)
        .post('/v1/auth/login')
        .set('x-internal-token', token)
        .send({ email: 'a@b.co', password: 'wrong password' });
    await login();
    expect((await login()).status).toBe(429);
  });

  it('only allows CORS from configured origins', async () => {
    app = await buildTestApp(prisma, {
      config: testConfig({ CORS_ORIGINS: 'https://rosseti-ks.com' }),
    });

    const allowed = await request(app.server)
      .get('/health')
      .set('Origin', 'https://rosseti-ks.com');
    const denied = await request(app.server).get('/health').set('Origin', 'https://evil.example');

    expect(allowed.headers['access-control-allow-origin']).toBe('https://rosseti-ks.com');
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('does not leak internals on unexpected errors', async () => {
    app = await buildApp({ config: testConfig(), prisma, jobs: new RecordingPublisher() });
    app.get('/boom', async () => {
      throw new Error('secret database detail');
    });
    await app.ready();

    const res = await request(app.server).get('/boom');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
      requestId: res.headers['x-request-id'],
    });
    expect(JSON.stringify(res.body)).not.toContain('secret');
    // Counted for alerting.
    const metrics = await request(app.server).get('/metrics');
    expect(metrics.text).toContain('http_unhandled_errors_total 1');
  });

  describe('JWT auth in HttpOnly cookies', () => {
    async function appWithProtectedRoute() {
      const instance = await buildApp({
        config: testConfig(),
        prisma,
        jobs: new RecordingPublisher(),
      });
      instance.get('/admin-only', { preHandler: instance.requireRole('ADMIN') }, async (req) => ({
        sub: req.user.sub,
      }));
      instance.post('/test-login', async (req, reply) => {
        const { role } = req.body as { role: 'ADMIN' | 'CUSTOMER' };
        await reply.setAuthCookie({ sub: 'user-1', role });
        return { ok: true };
      });
      await instance.ready();
      return instance;
    }

    it('issues the session as an HttpOnly, SameSite cookie', async () => {
      app = await appWithProtectedRoute();

      const res = await request(app.server).post('/test-login').send({ role: 'ADMIN' });

      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toContain(`${AUTH_COOKIE}=`);
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toMatch(/SameSite=Strict/i);
    });

    it('rejects requests without a session cookie with 401', async () => {
      app = await appWithProtectedRoute();

      const res = await request(app.server).get('/admin-only');

      expect(res.status).toBe(401);
      expect(res.body.code).toBe('UNAUTHORIZED');
    });

    it('rejects a tampered token with 401', async () => {
      app = await appWithProtectedRoute();

      const res = await request(app.server)
        .get('/admin-only')
        .set(
          'Cookie',
          `${AUTH_COOKIE}=eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4Iiwicm9sZSI6IkFETUlOIn0.bad`,
        );

      expect(res.status).toBe(401);
    });

    it('rejects a valid session with the wrong role with 403', async () => {
      app = await appWithProtectedRoute();
      const agent = request.agent(app.server);
      await agent.post('/test-login').send({ role: 'CUSTOMER' });

      const res = await agent.get('/admin-only');

      expect(res.status).toBe(403);
      expect(res.body.code).toBe('FORBIDDEN');
    });

    it('allows a valid session with the right role', async () => {
      app = await appWithProtectedRoute();
      const agent = request.agent(app.server);
      await agent.post('/test-login').send({ role: 'ADMIN' });

      const res = await agent.get('/admin-only');

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ sub: 'user-1' });
    });
  });
});
