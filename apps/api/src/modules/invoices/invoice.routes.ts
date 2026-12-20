import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { InvoiceService } from './invoice.service.js';
import { invoiceSettingsSchema } from './invoice.schemas.js';

export const adminInvoiceRoutes =
  (
    invoices: InvoiceService,
    settings: SettingsService,
    requireStaff: RequireStaff,
  ): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/orders/:id/invoice', anyStaff, async (req) =>
      invoices.forStaff(req.staff!, idParams.parse(req.params).id),
    );

    app.get('/settings/invoice', anyStaff, async () => settings.invoiceSettings());

    app.put('/settings/invoice', { preHandler: requireStaff('ADMIN') }, async (req) =>
      settings.saveInvoiceSettings(req.staff!, invoiceSettingsSchema.parse(req.body)),
    );

    app.post('/invoices/preview', anyStaff, async (req) =>
      invoices.preview(invoiceSettingsSchema.parse(req.body)),
    );
  };

export const customerInvoiceRoutes =
  (invoices: InvoiceService): FastifyPluginAsync =>
  async (app) => {
    app.get(
      '/account/orders/:id/invoice',
      { preHandler: app.requireCustomer },
      async (req, reply) => {
        reply.header('cache-control', 'private, no-store');
        return invoices.forCustomer(req.customerId!, idParams.parse(req.params).id);
      },
    );
  };
