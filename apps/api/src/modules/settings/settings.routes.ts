import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { SettingsService } from './settings.service.js';
import {
  alertSettingsSchema,
  shopProfileSchema,
  updateSettingsSchema,
} from './settings.schemas.js';

export const publicSettingsRoutes =
  (settings: SettingsService): FastifyPluginAsync =>
  async (app) => {
    // Shown as "free delivery from X" on the storefront. Prices are re-checked at checkout.
    app.get('/settings/delivery', async (_req, reply) => {
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return settings.delivery();
    });

    // Delivery prices and payment methods for the bag and checkout.
    app.get('/settings/checkout', async (_req, reply) => {
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return settings.checkout();
    });

    // Contact details for the footer and contact page.
    app.get('/settings/shop', async (_req, reply) => {
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      // Until the admin fills in the details, the shop's known public ones.
      return (
        (await settings.shop()) ?? {
          name: 'Rosseti',
          address: 'Albi Mall, Kati III',
          city: 'Prishtinë',
          instagram: 'https://www.instagram.com/rosseti.ks/',
        }
      );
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

    app.get('/settings/shop', { preHandler: requireStaff('ADMIN', 'STAFF') }, async () =>
      settings.shop(),
    );

    app.put('/settings/shop', { preHandler: requireStaff('ADMIN') }, async (req) =>
      settings.saveShop(req.staff!, shopProfileSchema.parse(req.body)),
    );

    // Who gets shop alert emails, and which ones.
    app.get('/settings/alerts', { preHandler: requireStaff('ADMIN') }, async () =>
      settings.alertSettings(),
    );

    app.put('/settings/alerts', { preHandler: requireStaff('ADMIN') }, async (req) =>
      settings.saveAlertSettings(req.staff!, alertSettingsSchema.parse(req.body)),
    );
  };
