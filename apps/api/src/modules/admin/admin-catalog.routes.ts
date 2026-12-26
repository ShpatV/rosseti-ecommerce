import type { FastifyPluginAsync } from 'fastify';
import type { RequireStaff } from '../auth/guards.js';
import type { AdminCatalogService } from './admin-catalog.service.js';
import {
  categoryInput,
  createProductSchema,
  createSaleSchema,
  idParams,
  listAdminProductsSchema,
  saleScopeSchema,
  stockAdjustmentSchema,
  updateCategorySchema,
  updateProductSchema,
  updateVariantSchema,
  variantInput,
} from './admin-catalog.schemas.js';

export const adminCatalogRoutes =
  (catalog: AdminCatalogService, requireStaff: RequireStaff): FastifyPluginAsync =>
  async (app) => {
    const anyStaff = { preHandler: requireStaff('ADMIN', 'STAFF') };
    const adminOnly = { preHandler: requireStaff('ADMIN') };
    // Admin data is private and always fresh.
    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.get('/products', anyStaff, async (req) =>
      catalog.listProducts(listAdminProductsSchema.parse(req.query)),
    );

    app.get('/products/:id', anyStaff, async (req) =>
      catalog.getProduct(idParams.parse(req.params).id),
    );

    app.post('/products', anyStaff, async (req, reply) => {
      const product = await catalog.createProduct(req.staff!, createProductSchema.parse(req.body));
      return reply.code(201).send(product);
    });

    app.patch('/products/:id', anyStaff, async (req) =>
      catalog.updateProduct(
        req.staff!,
        idParams.parse(req.params).id,
        updateProductSchema.parse(req.body),
      ),
    );

    app.delete('/products/:id', adminOnly, async (req, reply) => {
      await catalog.archiveProduct(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });

    // Discounts cost money: only admins change many prices at once.
    app.post('/sales', adminOnly, async (req) =>
      catalog.startSale(req.staff!, createSaleSchema.parse(req.body)),
    );

    app.delete('/sales', adminOnly, async (req) =>
      catalog.endSale(req.staff!, saleScopeSchema.parse(req.query).categoryId),
    );

    app.post('/products/:id/variants', anyStaff, async (req, reply) => {
      const v = await catalog.addVariant(
        req.staff!,
        idParams.parse(req.params).id,
        variantInput.parse(req.body),
      );
      return reply.code(201).send(v);
    });

    app.patch('/variants/:id', anyStaff, async (req) =>
      catalog.updateVariant(
        req.staff!,
        idParams.parse(req.params).id,
        updateVariantSchema.parse(req.body),
      ),
    );

    app.post('/variants/:id/stock-adjustments', anyStaff, async (req) => {
      const { delta, reason } = stockAdjustmentSchema.parse(req.body);
      return catalog.adjustStock(req.staff!, idParams.parse(req.params).id, delta, reason);
    });

    app.get('/categories', anyStaff, async () => catalog.listCategories());

    app.post('/categories', anyStaff, async (req, reply) => {
      const c = await catalog.createCategory(req.staff!, categoryInput.parse(req.body));
      return reply.code(201).send(c);
    });

    app.patch('/categories/:id', anyStaff, async (req) =>
      catalog.updateCategory(
        req.staff!,
        idParams.parse(req.params).id,
        updateCategorySchema.parse(req.body),
      ),
    );

    app.delete('/categories/:id', adminOnly, async (req, reply) => {
      await catalog.deleteCategory(req.staff!, idParams.parse(req.params).id);
      return reply.code(204).send();
    });
  };
