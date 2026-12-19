import type { FastifyPluginAsync } from 'fastify';
import { checkoutBodySchema } from './orders.schemas.js';
import type { OrderService } from './orders.service.js';

export const ordersRoutes =
  (orders: OrderService, opts: { checkoutRateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    // Presentation layer: validate input, call the service, shape the response.
    app.post(
      '/orders',
      // Stricter limit on checkout than on browsing.
      { config: { rateLimit: { max: opts.checkoutRateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const body = checkoutBodySchema.parse(req.body);
        const order = await orders.checkout(body);
        return reply.code(201).send(order);
      },
    );
  };
