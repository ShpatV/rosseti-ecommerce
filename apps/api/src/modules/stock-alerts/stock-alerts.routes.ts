import type { FastifyPluginAsync } from 'fastify';
import type { StockAlertsService } from './stock-alerts.service.js';
import { subscribeSchema } from './stock-alerts.schemas.js';

export const stockAlertRoutes =
  (alerts: StockAlertsService, opts: { rateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    app.post(
      '/stock-alerts',
      { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        await alerts.subscribe(subscribeSchema.parse(req.body));
        reply.header('cache-control', 'no-store');
        return reply.code(202).send({ ok: true });
      },
    );
  };
