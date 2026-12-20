import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { LoyaltyService } from './loyalty.service.js';
import { createRewardSchema, listLoyaltySchema } from './loyalty.schemas.js';

export const adminLoyaltyRoutes =
  (loyalty: LoyaltyService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    // Personal data: private, never cached.
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/loyalty', { preHandler: requireStaff('ADMIN', 'STAFF') }, async (req) =>
      loyalty.list(req.staff!, listLoyaltySchema.parse(req.query)),
    );

    // Discounts cost money: only admins hand them out.
    app.post('/loyalty/rewards', { preHandler: requireStaff('ADMIN') }, async (req, reply) => {
      const r = await loyalty.createReward(req.staff!, createRewardSchema.parse(req.body));
      return reply.code(201).send(r);
    });
  };
