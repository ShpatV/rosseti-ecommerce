import { recordPaymentSchema } from '../payments/payments.schemas.js';
import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from './admin-catalog.schemas.js';
import type { AdminOrdersService } from './admin-orders.service.js';
import {
  changeStatusSchema,
  listInventorySchema,
  listOrdersSchema,
} from './admin-orders.schemas.js';

export const adminOrdersRoutes =
  (orders: AdminOrdersService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    // Customer data and exact stock: private, never cached.
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/orders', anyStaff, async (req) =>
      orders.listOrders(req.staff!, listOrdersSchema.parse(req.query)),
    );

    app.get('/orders/:id', anyStaff, async (req) =>
      orders.getOrder(req.staff!, idParams.parse(req.params).id),
    );

    app.post('/orders/:id/status', anyStaff, async (req) => {
      const { status, note } = changeStatusSchema.parse(req.body);
      return orders.changeStatus(req.staff!, idParams.parse(req.params).id, status, note);
    });

    app.post('/orders/:id/payments', anyStaff, async (req) =>
      orders.recordPayment(
        req.staff!,
        idParams.parse(req.params).id,
        recordPaymentSchema.parse(req.body),
      ),
    );

    app.get('/inventory', anyStaff, async (req) =>
      orders.listInventory(listInventorySchema.parse(req.query), req.staff!),
    );
  };
