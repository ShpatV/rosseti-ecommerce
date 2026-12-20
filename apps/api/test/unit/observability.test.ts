import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import { registerErrorHandler } from '../../src/plugins/error-handler.js';
import { requestIdFrom } from '../../src/plugins/observability.js';

describe('request ids', () => {
  it('keeps a well-formed id from the load balancer', () => {
    expect(requestIdFrom('7f6c0c1e-2b9b-4d55-9a0f-0d0a4b0c1d2e')).toBe(
      '7f6c0c1e-2b9b-4d55-9a0f-0d0a4b0c1d2e',
    );
    expect(requestIdFrom('cf-ray_8a1b2c3d4e5f-PRN')).toBe('cf-ray_8a1b2c3d4e5f-PRN');
  });

  it('replaces missing, oversized or log-injecting ids with a fresh uuid', () => {
    for (const bad of [undefined, '', 'a'.repeat(200), 'abc\ninjected', ['x', 'y']]) {
      expect(requestIdFrom(bad)).toMatch(/^[0-9a-f-]{36}$/);
    }
  });

  it('puts the request id in 500 responses so support can find the log line', async () => {
    const app = Fastify({ logger: false, genReqId: () => 'req-123' });
    registerErrorHandler(app);
    app.get('/boom', async () => {
      throw new Error('database password is hunter2');
    });
    const res = await app.inject('/boom');
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({
      code: 'INTERNAL_ERROR',
      message: 'Internal Server Error',
      requestId: 'req-123',
    });
    await app.close();
  });
});
