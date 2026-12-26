import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { productViewSchema } from '../interest/interest.schemas.js';
import type { InterestService } from '../interest/interest.service.js';

/** Page templates, not raw paths: labels stay few and carry no personal data. */
export const VITAL_PAGES = [
  '/',
  '/shop',
  '/shop/[category]',
  '/products/[slug]',
  '/custom',
  '/cart',
  '/checkout',
  '/account',
  '/pages/[slug]',
  'other',
] as const;

export const vitalSchema = z.strictObject({
  name: z.enum(['LCP', 'INP', 'CLS', 'FCP', 'TTFB']),
  value: z.number().min(0).max(600_000),
  page: z.enum(VITAL_PAGES),
  rating: z.enum(['good', 'needs-improvement', 'poor']),
});

/**
 * Beacons from the storefront, sent only after the shopper accepts analytics
 * cookies. Core Web Vitals feed a histogram; product views are added up per
 * product and hour. Neither says who the shopper was.
 */
export const telemetryRoutes =
  (interest: InterestService, opts: { rateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    app.post(
      '/telemetry/vitals',
      { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const v = vitalSchema.parse(req.body);
        // CLS is unitless (0.1 is "good"): scale so it shares the ms buckets.
        const value = v.name === 'CLS' ? v.value * 1000 : v.value;
        app.metrics.webVitals.observe({ name: v.name, page: v.page, rating: v.rating }, value);
        return reply.code(204).send();
      },
    );

    app.post(
      '/telemetry/product-views',
      { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        interest.record(productViewSchema.parse(req.body));
        return reply.code(204).send();
      },
    );
  };
