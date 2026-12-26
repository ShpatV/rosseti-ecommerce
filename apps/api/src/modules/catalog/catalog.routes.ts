import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import {
  listProductsQuerySchema,
  productCardsQuerySchema,
  productSlugParamsSchema,
  recommendationsQuerySchema,
} from './catalog.schemas.js';
import type { CatalogService } from './catalog.service.js';

/**
 * Public, read-only. Responses are cacheable by Cloudflare for 60s and served
 * stale for 5 min while revalidating, so a drop's traffic mostly hits the CDN.
 * Stock is re-checked at checkout, so short caching never causes oversell.
 */
const CDN_CACHE = 'public, max-age=0, s-maxage=60, stale-while-revalidate=300';
const cacheable = (reply: FastifyReply) => reply.header('cache-control', CDN_CACHE);

export const catalogRoutes =
  (catalog: CatalogService): FastifyPluginAsync =>
  async (app) => {
    app.get('/products', async (req, reply) => {
      const query = listProductsQuerySchema.parse(req.query);
      cacheable(reply);
      return catalog.listProducts(query);
    });

    app.get('/products/:slug', async (req, reply) => {
      const { slug } = productSlugParamsSchema.parse(req.params);
      const product = await catalog.getProduct(slug);
      cacheable(reply);
      return product;
    });

    app.get('/products/:slug/related', async (req, reply) => {
      const { slug } = productSlugParamsSchema.parse(req.params);
      const related = await catalog.related(slug);
      cacheable(reply);
      return related;
    });

    app.get('/product-cards', async (req, reply) => {
      const { slugs } = productCardsQuerySchema.parse(req.query);
      cacheable(reply);
      return catalog.cardsBySlug(slugs);
    });

    // "Picked for you". The browser sends what it viewed; nothing is stored here.
    app.get('/recommendations', async (req, reply) => {
      const { recent } = recommendationsQuerySchema.parse(req.query);
      const picks = await catalog.recommend(recent);
      cacheable(reply);
      return picks;
    });

    app.get('/sale', async (_req, reply) => {
      const summary = await catalog.saleSummary();
      cacheable(reply);
      return summary;
    });

    app.get('/categories', async (_req, reply) => {
      cacheable(reply);
      return catalog.categoryTree();
    });
  };
