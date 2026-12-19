import type { FastifyPluginAsync } from 'fastify';
import { checkoutBodySchema, quoteBodySchema } from './orders.schemas.js';
import type { OrderService } from './orders.service.js';

export const ordersRoutes =
  (orders: OrderService, opts: { checkoutRateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    // Presentation layer: validate input, call the service, shape the response.
    app.post('/cart/quote', async (req) => orders.quote(quoteBodySchema.parse(req.body)));

    app.post(
      '/orders',
      // Stricter limit on checkout than on browsing.
      { config: { rateLimit: { max: opts.checkoutRateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const { created, ...order } = await orders.checkout(checkoutBodySchema.parse(req.body));
        return reply.code(created ? 201 : 200).send(order);
      },
    );
  };
