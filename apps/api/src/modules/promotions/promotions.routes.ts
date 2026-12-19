import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { PromotionsService } from './promotions.service.js';
import { createPromotionSchema, updatePromotionSchema } from './promotions.schemas.js';

export const adminPromotionRoutes =
  (promotions: PromotionsService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    // Discounts cost money: only admins create or change them.
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/promotions', anyStaff, async () => promotions.list());

    app.post('/promotions', adminOnly, async (req, reply) => {
      const p = await promotions.create(req.staff!, createPromotionSchema.parse(req.body));
      return reply.code(201).send(p);
    });

    app.patch('/promotions/:id', adminOnly, async (req) =>
      promotions.update(
        req.staff!,
        idParams.parse(req.params).id,
        updatePromotionSchema.parse(req.body),
      ),
    );
  };
