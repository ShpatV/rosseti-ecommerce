import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { AssistantAdminService } from './assistant-admin.service.js';
import {
  askSchema,
  assistantSettingsSchema,
  createAnswerSchema,
  idParams,
  importSchema,
  infoQuerySchema,
  MAX_CSV_BYTES,
  resolveMissSchema,
  updateAnswerSchema,
} from './assistant.schemas.js';
import type { AssistantService } from './assistant.service.js';

export const assistantRoutes =
  (assistant: AssistantService, opts: { rateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    const limited = { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } };

    app.get('/assistant', async (req, reply) => {
      const { locale } = infoQuerySchema.parse(req.query);
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return assistant.info(locale);
    });

    app.post('/assistant/ask', limited, async (req, reply) => {
      const input = askSchema.parse(req.body);
      reply.header('cache-control', 'no-store');
      return assistant.ask(input, { ip: req.ip });
    });

    app.post('/assistant/wrong', limited, async (req, reply) => {
      await assistant.reportWrong(askSchema.parse(req.body));
      return reply.code(204).send();
    });
  };

export const adminAssistantRoutes =
  (
    admin: AssistantAdminService,
    assistant: AssistantService,
    settings: SettingsService,
    requireStaff: RequireStaff,
  ): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/assistant/settings', anyStaff, async () => settings.assistant());
    app.get('/assistant/ai', anyStaff, async () => assistant.aiStatus());
    // What shoppers see: only admins switch it.
    app.put('/assistant/settings', { preHandler: requireStaff('ADMIN') }, async (req) =>
      settings.saveAssistant(req.staff!, assistantSettingsSchema.parse(req.body)),
    );

    // Works while the chat is off and saves nothing.
    app.post('/assistant/try', anyStaff, async (req) =>
      assistant.answer(askSchema.parse(req.body), { ip: null }),
    );

    app.get('/assistant/answers', anyStaff, async () => admin.answers());
    app.post('/assistant/starters', anyStaff, async (req, reply) =>
      reply.code(201).send(await admin.loadStarters(req.staff!)),
    );
    app.post('/assistant/answers', anyStaff, async (req, reply) =>
      reply.code(201).send(await admin.create(req.staff!, createAnswerSchema.parse(req.body))),
    );
    app.put('/assistant/answers/:id', anyStaff, async (req) =>
      admin.update(req.staff!, idParams.parse(req.params).id, updateAnswerSchema.parse(req.body)),
    );
    app.delete('/assistant/answers/:id', anyStaff, async (req, reply) => {
      await admin.remove(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });

    // Every question the chat knows or missed, to work through in Excel and load again.
    app.get('/assistant/questions.csv', anyStaff, async (_req, reply) =>
      reply
        .header('content-type', 'text/csv; charset=utf-8')
        .header('content-disposition', 'attachment; filename="rosseti-chat-questions.csv"')
        .send(await admin.questionsCsv()),
    );
    app.post(
      '/assistant/questions/import',
      // Room for the JSON escapes around the file.
      { ...anyStaff, bodyLimit: 2 * MAX_CSV_BYTES },
      async (req) => admin.importCsv(req.staff!, importSchema.parse(req.body).csv),
    );

    app.get('/assistant/misses', anyStaff, async () => admin.misses());
    app.post('/assistant/misses/:id/teach', anyStaff, async (req, reply) => {
      const { id } = idParams.parse(req.params);
      const { answerId, locale } = resolveMissSchema.parse(req.body);
      await admin.teach(req.staff!, id, answerId, locale);
      return reply.code(204).send();
    });
    app.delete('/assistant/misses/:id', anyStaff, async (req, reply) => {
      await admin.dismiss(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });
  };
