import { afterAll, afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createTestPrisma } from '../helpers/db.js';
import { buildTestApp, testConfig } from '../helpers/app.js';

const prisma = createTestPrisma();
const TOKEN = 'metrics-token-0123456789abcdef0123456789';

describe('monitoring', () => {
  let app: FastifyInstance | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });
  afterAll(() => prisma.$disconnect());

  it('echoes the request id, or creates one', async () => {
    app = await buildTestApp(prisma);
    const given = await request(app.server).get('/health').set('x-request-id', 'lb-abc-123');
    expect(given.headers['x-request-id']).toBe('lb-abc-123');
    const fresh = await request(app.server).get('/health');
    expect(fresh.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('exposes Prometheus metrics per route pattern, behind a token', async () => {
    app = await buildTestApp(prisma, { config: testConfig({ METRICS_TOKEN: TOKEN }) });
    await request(app.server).get('/v1/products/does-not-exist');
    await request(app.server).get('/v1/products?pageSize=1');

    expect((await request(app.server).get('/metrics')).status).toBe(401);
    expect(
      (await request(app.server).get('/metrics').set('authorization', 'Bearer wrong')).status,
    ).toBe(401);

    const res = await request(app.server).get('/metrics').set('authorization', `Bearer ${TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/plain');
    expect(res.text).toMatch(
      /http_request_duration_seconds_count\{method="GET",route="\/v1\/products\/:slug",status_code="404"\} 1/,
    );
    expect(res.text).toContain('route="/v1/products"');
    // Raw paths never become labels (unbounded cardinality, data leaks).
    expect(res.text).not.toContain('does-not-exist');
    expect(res.text).toContain('nodejs_eventloop_lag_seconds');
    expect(res.text).toContain('db_up 1');
  });

  it('is switched off in production without a token', async () => {
    app = await buildTestApp(prisma, {
      config: testConfig({ NODE_ENV: 'production' }),
    });
    expect((await request(app.server).get('/metrics')).status).toBe(404);
  });

  it('collects Core Web Vitals from shoppers who allowed analytics', async () => {
    app = await buildTestApp(prisma, { config: testConfig({ METRICS_TOKEN: TOKEN }) });
    const ok = await request(app.server)
      .post('/v1/telemetry/vitals')
      .send({ name: 'LCP', value: 1234.5, page: '/products/[slug]', rating: 'good' });
    expect(ok.status).toBe(204);

    const extra = await request(app.server)
      .post('/v1/telemetry/vitals')
      .send({ name: 'LCP', value: 1, page: '/', rating: 'good', userAgent: 'x' });
    expect(extra.status).toBe(400);
    const unknown = await request(app.server)
      .post('/v1/telemetry/vitals')
      .send({ name: 'FAKE', value: 1, page: '/', rating: 'good' });
    expect(unknown.status).toBe(400);

    const metrics = await request(app.server)
      .get('/metrics')
      .set('authorization', `Bearer ${TOKEN}`);
    expect(metrics.text).toMatch(
      /web_vitals_count\{name="LCP",page="\/products\/\[slug\]",rating="good"\} 1/,
    );
  });
});
