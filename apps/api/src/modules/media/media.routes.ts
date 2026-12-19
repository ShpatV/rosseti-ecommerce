import multipart from '@fastify/multipart';
import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { AppError } from '../../lib/errors.js';
import type { MediaService } from './media.service.js';
import type { LocalMediaStorage } from './media-storage.js';

class FileTooLargeError extends AppError {
  readonly statusCode = 413;
  readonly code = 'FILE_TOO_LARGE';
}
class MissingFileError extends AppError {
  readonly statusCode = 400;
  readonly code = 'FILE_REQUIRED';
}

export const adminMediaRoutes =
  (media: MediaService, requireStaff: RequireStaff, maxBytes: number): FastifyPluginAsync =>
  async (app) => {
    await app.register(multipart, {
      limits: { fileSize: maxBytes, files: 1, fields: 0, parts: 2, headerPairs: 50 },
    });

    app.post(
      '/uploads/images',
      {
        preHandler: requireStaff('ADMIN', 'STAFF'),
        config: { multipart: true, rateLimit: { max: 60, timeWindow: '1 minute' } },
      },
      async (req, reply) => {
        let file;
        try {
          file = await req.file();
        } catch (e) {
          if ((e as { code?: string }).code === 'FST_FILES_LIMIT')
            throw new MissingFileError('Send one file');
          throw new MissingFileError('Send the photo as multipart form data in a "file" field');
        }
        if (!file || file.fieldname !== 'file') throw new MissingFileError('Attach a photo');
        let buffer: Buffer;
        try {
          buffer = await file.toBuffer();
        } catch (e) {
          if ((e as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
            throw new FileTooLargeError(`Photos can be up to ${Math.round(maxBytes / 1048576)} MB`);
          }
          throw e;
        }
        const result = await media.uploadProductImage(req.staff!, buffer, file.filename);
        return reply.code(201).header('cache-control', 'no-store').send(result);
      },
    );
  };

/** Serves locally stored photos. In production a CDN serves the bucket instead. */
export const localMediaRoutes =
  (storage: LocalMediaStorage): FastifyPluginAsync =>
  async (app) => {
    app.get('/media/products/:file', async (req, reply) => {
      const { file } = req.params as { file: string };
      const body = await storage.read(`products/${file}`);
      if (!body) return reply.code(404).send({ code: 'NOT_FOUND', message: 'Not found' });
      return reply
        .header('content-type', 'image/webp')
        .header('cache-control', 'public, max-age=31536000, immutable')
        .header('content-security-policy', "default-src 'none'")
        .header('cross-origin-resource-policy', 'cross-origin')
        .send(body);
    });
  };
