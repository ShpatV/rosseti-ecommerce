import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { EmailTemplatesService } from './email-templates.service.js';
import {
  emailLookSchema,
  kindParams,
  previewSchema,
  templateBodySchema,
  testEmailSchema,
} from './email-templates.schemas.js';

export const adminEmailRoutes =
  (emails: EmailTemplatesService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    // What customers receive is the shop's voice: admins only.
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/emails', anyStaff, async () => emails.overview());

    app.put('/emails/look', adminOnly, async (req) =>
      emails.saveLook(req.staff!, emailLookSchema.parse(req.body)),
    );

    app.put('/emails/templates/:kind/:locale', adminOnly, async (req) => {
      const { kind, locale } = kindParams.parse(req.params);
      return emails.saveTemplate(req.staff!, kind, locale, templateBodySchema.parse(req.body));
    });

    app.delete('/emails/templates/:kind/:locale', adminOnly, async (req, reply) => {
      const { kind, locale } = kindParams.parse(req.params);
      await emails.resetTemplate(req.staff!, kind, locale);
      return reply.code(204).send();
    });

    app.post('/emails/preview', anyStaff, async (req) =>
      emails.preview(previewSchema.parse(req.body)),
    );

    app.post('/emails/test', adminOnly, async (req, reply) => {
      const { kind, locale } = testEmailSchema.parse(req.body);
      return reply.code(202).send(await emails.queueTest(kind, locale, req.staff!.email));
    });
  };
