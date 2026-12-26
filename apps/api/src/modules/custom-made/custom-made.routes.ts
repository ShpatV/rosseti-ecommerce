import multipart from '@fastify/multipart';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { AppError, BadRequestError } from '../../lib/errors.js';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { RequireStaff } from '../auth/guards.js';
import { MAX_FILE_BYTES, MAX_INSPIRATION, type UploadedFile } from './custom-files.js';
import { saveOptionsSchema, STYLE_GROUPS } from './custom-made.options.js';
import {
  acceptSchema,
  accessParams,
  changeRequestSchema,
  createRequestSchema,
  fileParams,
  listRequestsSchema,
  moveStatusSchema,
  optionsQuery,
  setPriceSchema,
  updateRequestSchema,
} from './custom-made.schemas.js';
import type { CustomMadeService } from './custom-made.service.js';

class UploadTooLargeError extends AppError {
  readonly statusCode = 413;
  readonly code = 'FILE_TOO_LARGE';
}

/**
 * One form: the "data" field (JSON) first, then the files. The data is checked
 * before any file is read, so a bad request costs nothing.
 */
async function readForm(req: FastifyRequest) {
  if (!req.isMultipart()) throw new BadRequestError('Send the request as form data');
  let input: ReturnType<typeof createRequestSchema.parse> | undefined;
  const files: UploadedFile[] = [];
  try {
    for await (const part of req.parts()) {
      if (part.type === 'field') {
        if (part.fieldname !== 'data' || input) throw new BadRequestError('Unexpected form field');
        let json: unknown;
        try {
          json = JSON.parse(String(part.value));
        } catch {
          throw new BadRequestError('The data field must be JSON');
        }
        input = createRequestSchema.parse(json);
        continue;
      }
      if (!input) throw new BadRequestError('Send the data field before the files');
      const kind =
        part.fieldname === 'logo'
          ? ('LOGO' as const)
          : part.fieldname === 'inspiration'
            ? ('INSPIRATION' as const)
            : undefined;
      const max = kind === 'LOGO' ? 1 : MAX_INSPIRATION;
      if (!kind || files.filter((f) => f.kind === kind).length >= max) {
        throw new BadRequestError('Too many files');
      }
      files.push({ kind, name: part.filename, buffer: await part.toBuffer() });
    }
  } catch (e) {
    if ((e as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
      throw new UploadTooLargeError(`Files can be up to ${MAX_FILE_BYTES / 1048576} MB each`);
    }
    throw e;
  }
  if (!input) throw new BadRequestError('The data field is missing');
  return { input, files };
}

export const publicCustomMadeRoutes =
  (custom: CustomMadeService, opts: { submitMax: number; linkMax: number }): FastifyPluginAsync =>
  async (app) => {
    await app.register(multipart, {
      limits: {
        fileSize: MAX_FILE_BYTES,
        files: 1 + MAX_INSPIRATION,
        fields: 1,
        fieldSize: 32 * 1024,
        parts: 2 + MAX_INSPIRATION,
        headerPairs: 50,
      },
    });

    app.get('/custom-made/options', async (req, reply) => {
      const { locale } = optionsQuery.parse(req.query);
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return custom.publicOptions(locale);
    });

    app.post(
      '/custom-made/requests',
      {
        config: {
          multipart: true,
          rateLimit: { max: opts.submitMax, timeWindow: '1 minute' },
        },
      },
      async (req, reply) => {
        const { input, files } = await readForm(req);
        const { created, ...body } = await custom.create(input, files, app.customerFromCookie(req));
        reply.header('cache-control', 'no-store');
        return reply.code(created ? 201 : 200).send(body);
      },
    );

    // The private link. The key is 122 random bits; the limit only slows down noise.
    const link = { config: { rateLimit: { max: opts.linkMax, timeWindow: '1 minute' } } };
    app.get('/custom-made/requests/:key', link, async (req, reply) => {
      reply.header('cache-control', 'no-store');
      return custom.view(accessParams.parse(req.params).key);
    });
    app.post('/custom-made/requests/:key/accept', link, async (req, reply) => {
      reply.header('cache-control', 'no-store');
      const { key } = accessParams.parse(req.params);
      return custom.accept(key, acceptSchema.parse(req.body).priceCents);
    });
    app.post('/custom-made/requests/:key/change', link, async (req, reply) => {
      reply.header('cache-control', 'no-store');
      const { key } = accessParams.parse(req.params);
      return custom.requestChange(key, changeRequestSchema.parse(req.body).message);
    });
  };

export const adminCustomMadeRoutes =
  (custom: CustomMadeService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/custom-made/options', anyStaff, async () => ({
      ...(await custom.options()),
      styleGroups: STYLE_GROUPS,
    }));
    app.put('/custom-made/options', adminOnly, async (req) => {
      const { version, options } = saveOptionsSchema.parse(req.body);
      return custom.saveOptions(req.staff!, version, options);
    });

    app.get('/custom-made/requests', anyStaff, async (req) =>
      custom.list(req.staff!, listRequestsSchema.parse(req.query)),
    );
    app.get('/custom-made/requests/:id', anyStaff, async (req) =>
      custom.get(req.staff!, idParams.parse(req.params).id),
    );
    app.patch('/custom-made/requests/:id', anyStaff, async (req) =>
      custom.update(req.staff!, idParams.parse(req.params).id, updateRequestSchema.parse(req.body)),
    );
    app.put('/custom-made/requests/:id/price', anyStaff, async (req) =>
      custom.setPrice(req.staff!, idParams.parse(req.params).id, setPriceSchema.parse(req.body)),
    );
    app.post('/custom-made/requests/:id/status', anyStaff, async (req) => {
      const { version, status, note } = moveStatusSchema.parse(req.body);
      return custom.move(req.staff!, idParams.parse(req.params).id, version, status, note);
    });
    app.delete('/custom-made/requests/:id', adminOnly, async (req, reply) => {
      await custom.remove(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });

    app.get('/custom-made/requests/:id/files/:fileId', anyStaff, async (req, reply) => {
      const { id, fileId } = fileParams.parse(req.params);
      const f = await custom.file(req.staff!, id, fileId);
      return (
        reply
          .type(f.contentType)
          // A download, never a page: an SVG opened here could otherwise run scripts.
          .header(
            'content-disposition',
            `attachment; filename*=UTF-8''${encodeURIComponent(f.originalName)}`,
          )
          .header('content-security-policy', "default-src 'none'; sandbox")
          .send(f.content)
      );
    });
  };
