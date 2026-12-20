import type { FastifyPluginAsync } from 'fastify';
import { checkoutBodySchema, quoteBodySchema, trackOrderSchema } from './orders.schemas.js';
import type { OrderTrackingService } from './order-tracking.service.js';
import type { OrderService } from './orders.service.js';

export const ordersRoutes =
  (
    orders: OrderService,
    opts: {
      checkoutRateLimitMax: number;
      tracking?: OrderTrackingService;
      trackRateLimitMax?: number;
    },
  ): FastifyPluginAsync =>
  async (app) => {
    // Presentation layer: validate input, call the service, shape the response.
    app.post('/cart/quote', async (req) => orders.quote(quoteBodySchema.parse(req.body)));

    app.post(
      '/orders',
      // Stricter limit on checkout than on browsing.
      { config: { rateLimit: { max: opts.checkoutRateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const { created, ...order } = await orders.checkout(
          checkoutBodySchema.parse(req.body),
          // A signed-in shopper's order shows up in their account.
          app.customerFromCookie(req),
        );
        return reply.code(created ? 201 : 200).send(order);
      },
    );

    const tracking = opts.tracking;
    if (tracking) {
      app.post(
        '/orders/track',
        // Same budget as a login: number + phone is a weak secret, so guessing must be slow.
        { config: { rateLimit: { max: opts.trackRateLimitMax ?? 10, timeWindow: '1 minute' } } },
        async (req, reply) => {
          const order = await tracking.track(trackOrderSchema.parse(req.body));
          return reply.header('cache-control', 'no-store').send(order);
        },
      );
    }
  };
