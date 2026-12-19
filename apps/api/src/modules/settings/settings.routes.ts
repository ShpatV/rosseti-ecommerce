import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { SettingsService } from './settings.service.js';
import { updateSettingsSchema } from './settings.schemas.js';

export const publicSettingsRoutes =
  (settings: SettingsService): FastifyPluginAsync =>
  async (app) => {
    // Shown as "free delivery from X" on the storefront. Prices are re-checked at checkout.
    app.get('/settings/delivery', async (_req, reply) => {
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return settings.delivery();
    });
  };

export const adminSettingsRoutes =
  (settings: SettingsService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/settings', { preHandler: requireStaff('ADMIN', 'STAFF') }, async () =>
      settings.get(),
    );

    // Prices are money: only admins change them.
    app.put('/settings', { preHandler: requireStaff('ADMIN') }, async (req) =>
      settings.update(req.staff!, updateSettingsSchema.parse(req.body)),
    );
  };
