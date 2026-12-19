import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config/env.js';
import type { PrismaClient } from './db/client.js';
import type { JobPublisher } from './jobs/queue.js';
import { securityPlugin } from './plugins/security.js';
import { authPlugin } from './plugins/auth.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { ordersRoutes } from './modules/orders/orders.routes.js';
import { OrderService } from './modules/orders/orders.service.js';
import { InventoryRepository } from './modules/inventory/inventory.repository.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { CatalogService } from './modules/catalog/catalog.service.js';
import { CatalogRepository } from './modules/catalog/catalog.repository.js';

export interface AppDeps {
  config: AppConfig;
  prisma: PrismaClient;
  jobs: JobPublisher;
}

/**
 * Builds the API without listening, so tests can drive it in-process.
 * Layers: routes (presentation) -> services (business) -> repositories (data).
 * The app is stateless: any replica can serve any request.
 */
export async function buildApp({ config, prisma, jobs }: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
    },
    trustProxy: config.TRUST_PROXY,
    bodyLimit: 100 * 1024,
  });

  registerErrorHandler(app);
  await app.register(securityPlugin, { config });
  await app.register(authPlugin, { config });

  const orders = new OrderService(prisma, new InventoryRepository(), jobs);
  const catalog = new CatalogService(new CatalogRepository(prisma));

  await app.register(healthRoutes(prisma));
  await app.register(catalogRoutes(catalog), { prefix: '/v1' });
  await app.register(
    ordersRoutes(orders, { checkoutRateLimitMax: config.CHECKOUT_RATE_LIMIT_MAX }),
    { prefix: '/v1' },
  );

  return app;
}
