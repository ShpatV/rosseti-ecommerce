import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { PagesService } from './pages.service.js';
import { NotFoundError } from '../../lib/errors.js';
import { localeQuery, savePageSchema, slugParams } from './pages.schemas.js';

/** An unknown slug is a missing page, not a bad request. */
function pageSlug(params: unknown) {
  const parsed = slugParams.safeParse(params);
  if (!parsed.success) throw new NotFoundError('Page not found');
  return parsed.data.slug;
}

const PUBLIC_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';

export const publicPageRoutes =
  (pages: PagesService): FastifyPluginAsync =>
  async (app) => {
    app.get('/pages', async (req, reply) => {
      reply.header('cache-control', PUBLIC_CACHE);
      return pages.listPublic(localeQuery.parse(req.query).locale);
    });

    app.get('/pages/:slug', async (req, reply) => {
      const slug = pageSlug(req.params);
      const page = await pages.getPublic(slug, localeQuery.parse(req.query).locale);
      reply.header('cache-control', PUBLIC_CACHE);
      return page;
    });
  };

export const adminPageRoutes =
  (pages: PagesService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/pages', anyStaff, async () => pages.listAll());
    app.get('/pages/:slug', anyStaff, async (req) => pages.get(pageSlug(req.params)));
    app.put('/pages/:slug', anyStaff, async (req) =>
      pages.save(req.staff!, pageSlug(req.params), savePageSchema.parse(req.body)),
    );
  };
