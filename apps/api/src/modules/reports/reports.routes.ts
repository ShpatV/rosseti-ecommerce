import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { InterestService } from '../interest/interest.service.js';
import type { ReportsService } from './reports.service.js';
import { rangeSchema } from './reports.schemas.js';

export const adminReportRoutes =
  (
    reports: ReportsService,
    interest: InterestService,
    requireStaff: RequireStaff,
  ): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    // Revenue is for the owners.
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/reports/operations', anyStaff, async (req) => reports.operations(req.staff!));

    app.get('/reports/interest', anyStaff, async (req) =>
      interest.report(rangeSchema.parse(req.query)),
    );

    app.get('/reports/sales', adminOnly, async (req) =>
      reports.sales(req.staff!, rangeSchema.parse(req.query)),
    );

    app.get('/reports/orders.csv', adminOnly, async (req, reply) => {
      const range = rangeSchema.parse(req.query);
      const csv = await reports.ordersCsv(req.staff!, range);
      return reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header(
          'content-disposition',
          `attachment; filename="rosseti-orders-${range.from}-${range.to}.csv"`,
        )
        .send(csv);
    });
  };
