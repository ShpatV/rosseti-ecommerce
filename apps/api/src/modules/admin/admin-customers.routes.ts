import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from './admin-catalog.schemas.js';
import type { AdminCustomersService } from './admin-customers.service.js';
import { listCustomersSchema } from './admin-customers.schemas.js';

export const adminCustomersRoutes =
  (customers: AdminCustomersService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    // Personal data: private, never cached.
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/customers', anyStaff, async (req) =>
      customers.list(req.staff!, listCustomersSchema.parse(req.query)),
    );

    app.get('/customers/:id', anyStaff, async (req) =>
      customers.get(req.staff!, idParams.parse(req.params).id),
    );
  };
