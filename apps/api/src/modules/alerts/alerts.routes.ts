import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { AlertsService } from './alerts.service.js';

export const adminAlertRoutes =
  (alerts: AlertsService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/alerts', anyStaff, async (req) => alerts.feed(req.staff!));

    app.post('/alerts/seen', anyStaff, async (req) => alerts.markSeen(req.staff!));
  };
