import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors.js';

/** Maps errors to safe JSON responses. Unknown errors never leak details. */
export function registerErrorHandler(app: FastifyInstance): void {
  app.setErrorHandler((err: FastifyError | Error, req, reply) => {
    if (err instanceof AppError) {
      return reply.code(err.statusCode).send(err.toJSON());
    }
    if (err instanceof ZodError) {
      return reply.code(400).send({
        code: 'VALIDATION_ERROR',
        message: 'Invalid request',
        issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    // Prisma: unique constraint -> 409, record to update not found -> 404.
    const prismaCode = (err as { code?: unknown }).code;
    if (err.name === 'PrismaClientKnownRequestError' && prismaCode === 'P2002') {
      return reply
        .code(409)
        .send({ code: 'CONFLICT', message: 'A record with this value already exists' });
    }
    if (err.name === 'PrismaClientKnownRequestError' && prismaCode === 'P2025') {
      return reply.code(404).send({ code: 'NOT_FOUND', message: 'Not found' });
    }
    const fe = err as FastifyError;
    if (fe.statusCode === 429) return reply.code(429).send(err);
    if (fe.statusCode && fe.statusCode >= 400 && fe.statusCode < 500) {
      return reply
        .code(fe.statusCode)
        .send({ code: fe.code ?? 'BAD_REQUEST', message: fe.message });
    }

    req.log.error({ err }, 'unhandled error');
    app.metrics?.unhandledErrors.inc();
    // The id lets support find the full log line; the error itself never leaks.
    return reply
      .code(500)
      .send({ code: 'INTERNAL_ERROR', message: 'Internal Server Error', requestId: req.id });
  });

  app.setNotFoundHandler((_req, reply) =>
    reply.code(404).send({ code: 'NOT_FOUND', message: 'Route not found' }),
  );
}
