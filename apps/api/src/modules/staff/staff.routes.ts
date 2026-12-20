import type { FastifyPluginAsync } from 'fastify';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { RequireStaff } from '../auth/guards.js';
import type { StaffService } from './staff.service.js';
import { createStaffSchema, setPasswordSchema, updateStaffSchema } from './staff.schemas.js';

/** Team management: admins only. */
export const adminStaffRoutes =
  (staff: StaffService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/staff', adminOnly, async () => staff.list());

    app.post('/staff', adminOnly, async (req, reply) =>
      reply.code(201).send(await staff.create(req.staff!, createStaffSchema.parse(req.body))),
    );

    app.patch('/staff/:id', adminOnly, async (req) =>
      staff.update(req.staff!, idParams.parse(req.params).id, updateStaffSchema.parse(req.body)),
    );

    app.post('/staff/:id/password', adminOnly, async (req, reply) => {
      const { password } = setPasswordSchema.parse(req.body);
      await staff.setPassword(req.staff!, idParams.parse(req.params).id, password);
      return reply.code(204).send();
    });
  };
