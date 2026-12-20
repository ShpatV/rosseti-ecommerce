import { randomUUID, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { collectDefaultMetrics, Counter, Gauge, Histogram, Registry } from 'prom-client';
import type { AppConfig } from '../config/env.js';
import type { PrismaClient } from '../db/client.js';

export const REQUEST_ID_HEADER = 'x-request-id';

/** Load balancer ids are kept when they are short and plain; anything else gets a uuid. */
export function requestIdFrom(header: string | string[] | undefined): string {
  return typeof header === 'string' && /^[\w.:-]{1,100}$/.test(header) ? header : randomUUID();
}

export interface AppMetrics {
  registry: Registry;
  unhandledErrors: Counter;
  webVitals: Histogram<'name' | 'page' | 'rating'>;
}

declare module 'fastify' {
  interface FastifyInstance {
    metrics: AppMetrics;
  }
}

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Prometheus metrics (free, self-hosted or Grafana Cloud free tier):
 * request rate, errors and latency per route pattern, Node runtime health,
 * database reachability and Core Web Vitals. Logs carry the request id.
 */
export const observabilityPlugin = fp<{ config: AppConfig; prisma: PrismaClient }>(
  async (app: FastifyInstance, { config, prisma }) => {
    const registry = new Registry();
    collectDefaultMetrics({ register: registry });

    const duration = new Histogram({
      name: 'http_request_duration_seconds',
      help: 'API response time by route pattern',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [registry],
    });
    const inFlight = new Gauge({
      name: 'http_requests_in_flight',
      help: 'Requests being served right now',
      registers: [registry],
    });
    const unhandledErrors = new Counter({
      name: 'http_unhandled_errors_total',
      help: 'Requests that ended in an unexpected 500',
      registers: [registry],
    });
    const webVitals = new Histogram({
      name: 'web_vitals',
      help: 'Core Web Vitals from shoppers who allowed analytics (ms; CLS x1000)',
      labelNames: ['name', 'page', 'rating'],
      buckets: [50, 100, 200, 500, 1000, 1800, 2500, 4000, 6000, 10000],
      registers: [registry],
    });
    new Gauge({
      name: 'db_up',
      help: '1 when the database answers',
      registers: [registry],
      async collect() {
        try {
          await prisma.$queryRaw`SELECT 1`;
          this.set(1);
        } catch {
          this.set(0);
        }
      },
    });

    app.decorate('metrics', { registry, unhandledErrors, webVitals });

    app.addHook('onRequest', async (req, reply) => {
      inFlight.inc();
      reply.header(REQUEST_ID_HEADER, req.id);
    });
    app.addHook('onResponse', async (req, reply) => {
      inFlight.dec();
      const route = req.routeOptions.url;
      if (route === '/metrics') return;
      duration.observe(
        { method: req.method, route: route ?? 'unmatched', status_code: String(reply.statusCode) },
        reply.elapsedTime / 1000,
      );
    });

    const deployed = config.NODE_ENV === 'production' || config.NODE_ENV === 'staging';
    if (deployed && !config.METRICS_TOKEN) return;

    app.get('/metrics', { config: { rateLimit: false } }, async (req, reply) => {
      if (config.METRICS_TOKEN) {
        const auth = req.headers.authorization ?? '';
        if (!safeEqual(auth, `Bearer ${config.METRICS_TOKEN}`)) {
          return reply.code(401).send({ code: 'UNAUTHORIZED', message: 'Metrics token required' });
        }
      }
      return reply.type(registry.contentType).send(await registry.metrics());
    });
  },
);
