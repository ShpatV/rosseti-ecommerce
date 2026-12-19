import type { FastifyPluginAsync } from 'fastify';
import type { PrismaClient } from '../../db/client.js';

/**
 * /health  liveness: the process is up (load balancer keeps or restarts it).
 * /ready   readiness: the database answers (load balancer sends traffic only then).
 */
export const healthRoutes =
  (prisma: PrismaClient): FastifyPluginAsync =>
  async (app) => {
    app.get('/health', async () => ({ status: 'ok' }));

    app.get('/ready', async (_req, reply) => {
      try {
        await prisma.$queryRaw`SELECT 1`;
        return { status: 'ready' };
      } catch {
        return reply.code(503).send({ status: 'unavailable' });
      }
    });
  };
