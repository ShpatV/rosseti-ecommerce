import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import { idParams } from '../admin/admin-catalog.schemas.js';
import { productSlugParamsSchema } from '../catalog/catalog.schemas.js';
import { createReviewSchema, listReviewsSchema, moderateReviewSchema } from './reviews.schemas.js';
import type { ReviewsService } from './reviews.service.js';

export const reviewRoutes =
  (reviews: ReviewsService, opts: { rateLimitMax: number }): FastifyPluginAsync =>
  async (app) => {
    app.get('/products/:slug/reviews', async (req, reply) => {
      const list = await reviews.list(productSlugParamsSchema.parse(req.params).slug);
      reply.header('cache-control', 'public, max-age=0, s-maxage=60, stale-while-revalidate=300');
      return list;
    });

    app.post(
      '/products/:slug/reviews',
      { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const { slug } = productSlugParamsSchema.parse(req.params);
        await reviews.create(slug, createReviewSchema.parse(req.body));
        reply.header('cache-control', 'no-store');
        return reply.code(202).send({ ok: true });
      },
    );
  };

export const adminReviewRoutes =
  (reviews: ReviewsService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/reviews', anyStaff, async (req) => {
      const { status, page } = listReviewsSchema.parse(req.query);
      return reviews.adminList(status, page);
    });

    app.patch('/reviews/:id', anyStaff, async (req) =>
      reviews.moderate(
        req.staff!,
        idParams.parse(req.params).id,
        moderateReviewSchema.parse(req.body).status,
      ),
    );
  };
