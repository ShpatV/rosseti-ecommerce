import { createHash } from 'node:crypto';
import Fastify, { type FastifyInstance } from 'fastify';
import type { AppConfig } from './config/env.js';
import type { PrismaClient } from './db/client.js';
import type { JobPublisher } from './jobs/queue.js';
import { securityPlugin } from './plugins/security.js';
import { observabilityPlugin, requestIdFrom, REQUEST_ID_HEADER } from './plugins/observability.js';
import { telemetryRoutes } from './modules/telemetry/telemetry.routes.js';
import { authPlugin } from './plugins/auth.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { ordersRoutes } from './modules/orders/orders.routes.js';
import { OrderTrackingRepository } from './modules/orders/order-tracking.repository.js';
import { OrderTrackingService } from './modules/orders/order-tracking.service.js';
import { EmailTemplatesRepository } from './modules/email-templates/email-templates.repository.js';
import { adminEmailRoutes } from './modules/email-templates/email-templates.routes.js';
import { EmailTemplatesService } from './modules/email-templates/email-templates.service.js';
import { adminInvoiceRoutes, customerInvoiceRoutes } from './modules/invoices/invoice.routes.js';
import { InvoiceService } from './modules/invoices/invoice.service.js';
import { LoyaltyRepository } from './modules/loyalty/loyalty.repository.js';
import { StockAlertsRepository } from './modules/stock-alerts/stock-alerts.repository.js';
import { stockAlertRoutes } from './modules/stock-alerts/stock-alerts.routes.js';
import { StockAlertsService } from './modules/stock-alerts/stock-alerts.service.js';
import { PaymentsRepository } from './modules/payments/payments.repository.js';
import { PaymentsService } from './modules/payments/payments.service.js';
import { adminStaffRoutes } from './modules/staff/staff.routes.js';
import { StaffService } from './modules/staff/staff.service.js';
import { AlertsRepository } from './modules/alerts/alerts.repository.js';
import { adminAlertRoutes } from './modules/alerts/alerts.routes.js';
import { AlertsService } from './modules/alerts/alerts.service.js';
import { adminLoyaltyRoutes } from './modules/loyalty/loyalty.routes.js';
import { LoyaltyService } from './modules/loyalty/loyalty.service.js';
import { SettingsRepository } from './modules/settings/settings.repository.js';
import { adminSettingsRoutes, publicSettingsRoutes } from './modules/settings/settings.routes.js';
import { SettingsService } from './modules/settings/settings.service.js';
import { settingsDefaults } from './modules/settings/settings.schemas.js';
import { OrderService } from './modules/orders/orders.service.js';
import { InventoryRepository } from './modules/inventory/inventory.repository.js';
import { catalogRoutes } from './modules/catalog/catalog.routes.js';
import { CatalogService } from './modules/catalog/catalog.service.js';
import { CatalogRepository } from './modules/catalog/catalog.repository.js';
import { ReviewsRepository } from './modules/reviews/reviews.repository.js';
import { adminReviewRoutes, reviewRoutes } from './modules/reviews/reviews.routes.js';
import { ReviewsService } from './modules/reviews/reviews.service.js';
import { AuthService } from './modules/auth/auth.service.js';
import { StaffRepository } from './modules/auth/staff.repository.js';
import { makeRequireStaff } from './modules/auth/guards.js';
import { staffAuthRoutes } from './modules/auth/auth.routes.js';
import { AuditRepository } from './modules/audit/audit.repository.js';
import { AdminCatalogRepository } from './modules/admin/admin-catalog.repository.js';
import { AdminCatalogService } from './modules/admin/admin-catalog.service.js';
import { adminCatalogRoutes } from './modules/admin/admin-catalog.routes.js';
import { AdminOrdersRepository } from './modules/admin/admin-orders.repository.js';
import { AdminOrdersService } from './modules/admin/admin-orders.service.js';
import { adminOrdersRoutes } from './modules/admin/admin-orders.routes.js';
import { LocalMediaStorage, S3MediaStorage } from './modules/media/media-storage.js';
import { MediaService } from './modules/media/media.service.js';
import { adminMediaRoutes, localMediaRoutes } from './modules/media/media.routes.js';
import { AdminCustomersRepository } from './modules/admin/admin-customers.repository.js';
import { AdminCustomersService } from './modules/admin/admin-customers.service.js';
import { adminCustomersRoutes } from './modules/admin/admin-customers.routes.js';
import { PromotionsRepository } from './modules/promotions/promotions.repository.js';
import { PromotionsService } from './modules/promotions/promotions.service.js';
import { adminPromotionRoutes } from './modules/promotions/promotions.routes.js';
import { InterestRepository } from './modules/interest/interest.repository.js';
import { FLUSH_EVERY_MS, InterestService } from './modules/interest/interest.service.js';
import { ReportsRepository } from './modules/reports/reports.repository.js';
import { ReportsService } from './modules/reports/reports.service.js';
import { adminReportRoutes } from './modules/reports/reports.routes.js';
import { CustomersRepository } from './modules/customers/customers.repository.js';
import { CustomersService } from './modules/customers/customers.service.js';
import { customerRoutes } from './modules/customers/customers.routes.js';
import { GoogleOidc, type GoogleIdentity } from './modules/customers/google.js';
import { googleRoutes } from './modules/customers/google.routes.js';
import { BannersRepository } from './modules/banners/banners.repository.js';
import { BannersService } from './modules/banners/banners.service.js';
import { adminBannerRoutes, publicBannerRoutes } from './modules/banners/banners.routes.js';
import { HomeService } from './modules/home/home.service.js';
import { HomeRepository } from './modules/home/home.repository.js';
import { adminHomeRoutes, publicHomeRoutes } from './modules/home/home.routes.js';
import { AssistantAdminService } from './modules/assistant/assistant-admin.service.js';
import { GeminiReader } from './modules/assistant/gemini.js';
import type { QuestionReader } from './modules/assistant/question-reader.js';
import { AssistantRepository } from './modules/assistant/assistant.repository.js';
import { adminAssistantRoutes, assistantRoutes } from './modules/assistant/assistant.routes.js';
import { AssistantService } from './modules/assistant/assistant.service.js';
import { PagesRepository } from './modules/pages/pages.repository.js';
import { PagesService } from './modules/pages/pages.service.js';
import { adminPageRoutes, publicPageRoutes } from './modules/pages/pages.routes.js';
import { CustomMadeRepository } from './modules/custom-made/custom-made.repository.js';
import {
  adminCustomMadeRoutes,
  publicCustomMadeRoutes,
} from './modules/custom-made/custom-made.routes.js';
import { CustomMadeService } from './modules/custom-made/custom-made.service.js';

export interface RouteEntry {
  method: string;
  url: string;
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Every route registered on the app (method + URL pattern). */
    routeTable: readonly RouteEntry[];
  }
}

export interface AppDeps {
  config: AppConfig;
  prisma: PrismaClient;
  jobs: JobPublisher;
  /** Google sign-in client; defaults to Google itself when GOOGLE_CLIENT_ID is set. */
  google?: GoogleIdentity;
  /** Reads chat questions; default: Gemini when there is a key. */
  questionReader?: QuestionReader;
}

/**
 * Builds the API without listening, so tests can drive it in-process.
 * Layers: routes (presentation) -> services (business) -> repositories (data).
 * The app is stateless: any replica can serve any request.
 */
export async function buildApp({
  config,
  prisma,
  jobs,
  google,
  questionReader,
}: AppDeps): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
    },
    trustProxy: config.TRUST_PROXY,
    bodyLimit: 100 * 1024,
    // Same id in every log line of a request, echoed to the client and in 500s.
    genReqId: (req) => requestIdFrom(req.headers[REQUEST_ID_HEADER]),
  });

  // Route table: lets tests check every endpoint (access control, coverage).
  const routeTable: RouteEntry[] = [];
  app.decorate('routeTable', routeTable);
  app.addHook('onRoute', (r) => {
    for (const method of [r.method].flat()) {
      if (method !== 'HEAD' && method !== 'OPTIONS') routeTable.push({ method, url: r.url });
    }
  });

  await app.register(observabilityPlugin, { config, prisma });
  registerErrorHandler(app);
  await app.register(securityPlugin, { config });
  await app.register(authPlugin, {
    config,
    // Resolved per request, after the composition root below has built it.
    customerSessionVersion: (id) => customers.sessionVersion(id),
  });

  // Composition root: wire repositories -> services -> routes.
  const inventory = new InventoryRepository();
  const promotions = new PromotionsService(
    prisma,
    new PromotionsRepository(prisma),
    new AuditRepository(),
  );
  // Env delivery values are only defaults until an admin saves settings.
  const settings = new SettingsService(
    prisma,
    new SettingsRepository(),
    new AuditRepository(),
    settingsDefaults(config),
  );
  const orders = new OrderService(prisma, inventory, jobs, settings, promotions);
  const emailTemplates = new EmailTemplatesService(
    prisma,
    new EmailTemplatesRepository(),
    settings,
    new AuditRepository(),
    jobs,
    config.SHOP_URL,
  );
  const reviews = new ReviewsService(prisma, new ReviewsRepository(), new AuditRepository());
  const catalog = new CatalogService(new CatalogRepository(prisma), settings, reviews);
  const auth = new AuthService(new StaffRepository(prisma));
  const requireStaff = makeRequireStaff(app, auth);
  const staffService = new StaffService(prisma, new AuditRepository());
  const payments = new PaymentsService(prisma, new PaymentsRepository(), new AuditRepository());
  const stockAlerts = new StockAlertsService(prisma, new StockAlertsRepository(), jobs);
  const adminCatalog = new AdminCatalogService(
    prisma,
    new AdminCatalogRepository(prisma),
    inventory,
    new AuditRepository(),
    stockAlerts,
  );
  const adminOrders = new AdminOrdersService(
    prisma,
    new AdminOrdersRepository(prisma),
    inventory,
    new AuditRepository(),
    jobs,
    promotions,
    settings,
    stockAlerts,
    payments,
  );
  const banners = new BannersService(prisma, new BannersRepository(prisma), new AuditRepository());
  const home = new HomeService(prisma, new HomeRepository(prisma), new AuditRepository());
  const pages = new PagesService(prisma, new PagesRepository(prisma), new AuditRepository());
  const customers = new CustomersService(prisma, new CustomersRepository(), jobs);
  const customMadeRepo = new CustomMadeRepository(prisma);
  const customMade = new CustomMadeService(prisma, customMadeRepo, new AuditRepository(), jobs);

  const interest = new InterestService(prisma, new InterestRepository());
  const saveViews = () =>
    interest.flush().catch((err: unknown) => app.log.error({ err }, 'saving product views failed'));
  const viewTimer = setInterval(saveViews, FLUSH_EVERY_MS).unref();
  app.addHook('onClose', async () => {
    clearInterval(viewTimer);
    await saveViews();
  });

  await app.register(healthRoutes(prisma));
  await app.register(telemetryRoutes(interest, { rateLimitMax: 60 }), { prefix: '/v1' });
  await app.register(catalogRoutes(catalog), { prefix: '/v1' });
  await app.register(reviewRoutes(reviews, { rateLimitMax: config.LOGIN_RATE_LIMIT_MAX }), {
    prefix: '/v1',
  });
  await app.register(adminReviewRoutes(reviews, requireStaff), { prefix: '/v1/admin' });
  await app.register(stockAlertRoutes(stockAlerts, { rateLimitMax: config.LOGIN_RATE_LIMIT_MAX }), {
    prefix: '/v1',
  });
  await app.register(publicSettingsRoutes(settings), { prefix: '/v1' });
  await app.register(
    ordersRoutes(orders, {
      checkoutRateLimitMax: config.CHECKOUT_RATE_LIMIT_MAX,
      tracking: new OrderTrackingService(prisma, new OrderTrackingRepository()),
      trackRateLimitMax: config.LOGIN_RATE_LIMIT_MAX,
    }),
    { prefix: '/v1' },
  );

  await app.register(
    staffAuthRoutes(auth, requireStaff, {
      loginRateLimitMax: config.LOGIN_RATE_LIMIT_MAX,
      sessionHours: config.STAFF_SESSION_HOURS,
      staff: staffService,
    }),
    { prefix: '/v1/admin/auth' },
  );
  await app.register(adminCatalogRoutes(adminCatalog, requireStaff), { prefix: '/v1/admin' });
  await app.register(adminStaffRoutes(staffService, requireStaff), { prefix: '/v1/admin' });
  await app.register(adminOrdersRoutes(adminOrders, requireStaff), { prefix: '/v1/admin' });
  await app.register(adminSettingsRoutes(settings, requireStaff), { prefix: '/v1/admin' });
  await app.register(adminEmailRoutes(emailTemplates, requireStaff), { prefix: '/v1/admin' });
  await app.register(
    adminLoyaltyRoutes(
      new LoyaltyService(
        prisma,
        new LoyaltyRepository(),
        settings,
        new AuditRepository(),
        jobs,
        emailTemplates,
      ),
      requireStaff,
    ),
    { prefix: '/v1/admin' },
  );
  await app.register(
    adminAlertRoutes(
      new AlertsService(
        prisma,
        new AlertsRepository(),
        new LoyaltyRepository(),
        settings,
        new PaymentsRepository(),
        customMadeRepo,
      ),
      requireStaff,
    ),
    { prefix: '/v1/admin' },
  );
  await app.register(
    adminCustomersRoutes(
      new AdminCustomersService(prisma, new AdminCustomersRepository()),
      requireStaff,
    ),
    { prefix: '/v1/admin' },
  );
  const storage =
    config.MEDIA_STORAGE === 's3'
      ? S3MediaStorage.fromConfig({
          endpoint: config.S3_ENDPOINT!,
          region: config.S3_REGION,
          bucket: config.S3_BUCKET!,
          accessKeyId: config.S3_ACCESS_KEY_ID!,
          secretAccessKey: config.S3_SECRET_ACCESS_KEY!,
          publicBase: config.MEDIA_PUBLIC_URL,
        })
      : new LocalMediaStorage(config.MEDIA_DIR, config.MEDIA_PUBLIC_URL);
  await app.register(
    adminMediaRoutes(
      new MediaService(prisma, storage, new AuditRepository()),
      requireStaff,
      config.MEDIA_MAX_BYTES,
    ),
    { prefix: '/v1/admin' },
  );
  if (storage instanceof LocalMediaStorage) await app.register(localMediaRoutes(storage));
  await app.register(adminPromotionRoutes(promotions, requireStaff), { prefix: '/v1/admin' });
  await app.register(
    adminReportRoutes(
      new ReportsService(prisma, new ReportsRepository(), settings),
      interest,
      requireStaff,
    ),
    { prefix: '/v1/admin' },
  );
  const googleEnabled = Boolean(config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET);
  app.get('/v1/auth/providers', async (_req, reply) => {
    reply.header('cache-control', 'public, max-age=300');
    return { google: googleEnabled };
  });
  if (googleEnabled) {
    const apiPublicUrl = config.API_PUBLIC_URL.replace(/\/$/, '');
    await app.register(
      googleRoutes(customers, {
        google:
          google ??
          new GoogleOidc(
            config.GOOGLE_CLIENT_ID!,
            config.GOOGLE_CLIENT_SECRET!,
            `${apiPublicUrl}/v1/auth/google/callback`,
          ),
        clientId: config.GOOGLE_CLIENT_ID!,
        apiPublicUrl,
        shopUrl: config.SHOP_URL,
        secureCookies: config.NODE_ENV === 'production' || config.NODE_ENV === 'staging',
        cookieDomain: config.COOKIE_DOMAIN,
        sessionDays: config.CUSTOMER_SESSION_DAYS,
        rateLimitMax: config.LOGIN_RATE_LIMIT_MAX,
        flowKey: createHash('sha256')
          .update(`google-oauth-flow:${config.JWT_SECRET}`)
          .digest('hex'),
      }),
      { prefix: '/v1' },
    );
  }
  await app.register(
    customerRoutes(customers, {
      loginRateLimitMax: config.LOGIN_RATE_LIMIT_MAX,
      sessionDays: config.CUSTOMER_SESSION_DAYS,
    }),
    { prefix: '/v1' },
  );
  const invoices = new InvoiceService(prisma, settings, new AuditRepository());
  await app.register(adminInvoiceRoutes(invoices, settings, requireStaff), { prefix: '/v1/admin' });
  await app.register(customerInvoiceRoutes(invoices), { prefix: '/v1' });
  await app.register(publicBannerRoutes(banners), { prefix: '/v1' });
  await app.register(adminBannerRoutes(banners, requireStaff), { prefix: '/v1/admin' });
  await app.register(publicHomeRoutes(home), { prefix: '/v1' });
  await app.register(adminHomeRoutes(home, requireStaff), { prefix: '/v1/admin' });
  const assistantRepo = new AssistantRepository(prisma);
  const reader =
    questionReader ??
    (config.GEMINI_API_KEY
      ? new GeminiReader(config.GEMINI_API_KEY, config.GEMINI_MODEL)
      : undefined);
  const assistant = new AssistantService(
    assistantRepo,
    catalog,
    settings,
    reader && {
      reader,
      secret: config.JWT_SECRET,
      onError: (err) => app.log.warn({ err }, 'Gemini could not read a chat question'),
    },
  );
  await app.register(
    assistantRoutes(assistant, { rateLimitMax: config.ASSISTANT_RATE_LIMIT_MAX }),
    { prefix: '/v1' },
  );
  await app.register(
    adminAssistantRoutes(
      new AssistantAdminService(prisma, assistantRepo, new AuditRepository()),
      assistant,
      settings,
      requireStaff,
    ),
    { prefix: '/v1/admin' },
  );
  await app.register(publicPageRoutes(pages), { prefix: '/v1' });
  await app.register(adminPageRoutes(pages, requireStaff), { prefix: '/v1/admin' });
  await app.register(
    publicCustomMadeRoutes(customMade, {
      submitMax: config.CHECKOUT_RATE_LIMIT_MAX,
      linkMax: 60,
    }),
    { prefix: '/v1' },
  );
  await app.register(adminCustomMadeRoutes(customMade, requireStaff), { prefix: '/v1/admin' });

  return app;
}
