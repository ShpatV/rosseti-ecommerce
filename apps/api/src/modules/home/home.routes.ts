import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { HomeService } from './home.service.js';
import { homeQuery, saveHomeSchema } from './home.schemas.js';

export const publicHomeRoutes =
  (home: HomeService): FastifyPluginAsync =>
  async (app) => {
    app.get('/home', async (req, reply) => {
      const { locale } = homeQuery.parse(req.query);
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return home.publicLayout(locale);
    });
  };

export const adminHomeRoutes =
  (home: HomeService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });
    app.get('/home', anyStaff, async () => home.layout());
    app.put('/home', anyStaff, async (req) =>
      home.save(req.staff!, saveHomeSchema.parse(req.body)),
    );
  };
