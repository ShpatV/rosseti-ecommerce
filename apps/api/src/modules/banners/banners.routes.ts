import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { BannersService } from './banners.service.js';
import { createBannerSchema, placementQuery, updateBannerSchema } from './banners.schemas.js';

export const publicBannerRoutes =
  (banners: BannersService): FastifyPluginAsync =>
  async (app) => {
    app.get('/banners', async (req, reply) => {
      const { placement, locale } = placementQuery.parse(req.query);
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return banners.live(placement, locale);
    });
  };

export const adminBannerRoutes =
  (banners: BannersService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/banners', anyStaff, async () => banners.listAll());

    app.post('/banners', anyStaff, async (req, reply) => {
      const b = await banners.create(req.staff!, createBannerSchema.parse(req.body));
      return reply.code(201).send(b);
    });

    app.patch('/banners/:id', anyStaff, async (req) =>
      banners.update(req.staff!, idParams.parse(req.params).id, updateBannerSchema.parse(req.body)),
    );

    app.delete('/banners/:id', anyStaff, async (req, reply) => {
      await banners.remove(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });
  };
