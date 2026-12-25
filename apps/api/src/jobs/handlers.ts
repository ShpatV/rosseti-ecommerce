import type { PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/env.js';
import type { PrismaClient } from '../db/client.js';
import { LogMailer, SmtpMailer } from '../modules/notifications/mailer.js';
import { NotificationService } from '../modules/notifications/notification.service.js';
import type { CustomEmailKind } from '../modules/custom-made/custom-emails.js';
import { JOBS } from './queue.js';
import { SHOP_TIME_ZONE } from '../modules/reports/reports.schemas.js';
import { AuditRepository } from '../modules/audit/audit.repository.js';
import { EmailTemplatesRepository } from '../modules/email-templates/email-templates.repository.js';
import { EmailTemplatesService } from '../modules/email-templates/email-templates.service.js';
import type { CustomerEmailKind, Locale } from '../modules/notifications/templates.js';
import { SettingsRepository } from '../modules/settings/settings.repository.js';
import { settingsDefaults } from '../modules/settings/settings.schemas.js';
import { SettingsService } from '../modules/settings/settings.service.js';

type Log = Pick<Logger, 'info' | 'error'>;

export function createNotificationService(
  config: Pick<
    AppConfig,
    | 'SMTP_URL'
    | 'MAIL_FROM'
    | 'SHOP_URL'
    | 'SHOP_NOTIFY_EMAIL'
    | 'DELIVERY_FEE_CENTS'
    | 'FREE_DELIVERY_FROM_CENTS'
  >,
  prisma: PrismaClient,
  log: Log,
): NotificationService {
  const mailer = config.SMTP_URL
    ? new SmtpMailer(config.SMTP_URL, config.MAIL_FROM)
    : new LogMailer(log);
  const settings = new SettingsService(
    prisma,
    new SettingsRepository(),
    new AuditRepository(),
    settingsDefaults(config),
  );
  // Read side only: workers render with the admin's wording, they never queue tests.
  const emails = new EmailTemplatesService(
    prisma,
    new EmailTemplatesRepository(),
    settings,
    new AuditRepository(),
    null,
    config.SHOP_URL,
  );
  return new NotificationService(prisma, mailer, {
    shopUrl: config.SHOP_URL,
    shopEmail: config.SHOP_NOTIFY_EMAIL,
    emails,
    alerts: settings,
  });
}

/** The morning stock email: 08:00 shop time, every day. */
export const STOCK_DIGEST_CRON = '0 8 * * *';

/**
 * Background job handlers. They run inside the API process by default
 * (RUN_JOBS_IN_API=true), so there is no extra service to pay for. If job
 * volume grows, run `node dist/worker.js` as its own service and set
 * RUN_JOBS_IN_API=false on the API. pg-boss hands each job to exactly one
 * process either way, and retries a job whose handler throws.
 */
export async function registerJobHandlers(
  boss: PgBoss,
  notifications: NotificationService,
  log: Log,
): Promise<void> {
  await boss.work<{ orderId: string }>(JOBS.orderCreated, async ([job]) => {
    if (!job) return;
    await notifications.orderCreated(job.data.orderId);
    log.info({ orderId: job.data.orderId }, 'order.created processed');
  });

  await boss.work<{ orderId: string; from: string; to: string }>(
    JOBS.orderStatusChanged,
    async ([job]) => {
      if (!job) return;
      await notifications.statusChanged(job.data.orderId, job.data.to);
      log.info(job.data, 'order.status-changed processed');
    },
  );

  await boss.work<{ promotionId: string }>(JOBS.loyaltyReward, async ([job]) => {
    if (!job) return;
    await notifications.loyaltyReward(job.data.promotionId);
    log.info(job.data, 'loyalty.reward processed');
  });

  await boss.work<{ kind: CustomerEmailKind; locale: Locale; to: string }>(
    JOBS.emailTest,
    async ([job]) => {
      if (!job) return;
      await notifications.testEmail(job.data.kind, job.data.locale, job.data.to);
      log.info({ kind: job.data.kind, locale: job.data.locale }, 'email.test processed');
    },
  );

  await boss.work(JOBS.stockDigest, async () => {
    await notifications.stockDigest();
    log.info('stock.digest processed');
  });
  // Upsert: every process registers the same schedule; pg-boss runs it once.
  await boss.schedule(JOBS.stockDigest, STOCK_DIGEST_CRON, null, { tz: SHOP_TIME_ZONE });

  await boss.work<{ customerId: string }>(JOBS.customerWelcome, async ([job]) => {
    if (!job) return;
    await notifications.welcome(job.data.customerId);
    log.info({ customerId: job.data.customerId }, 'customer.welcome processed');
  });

  await boss.work<{ customerId: string; token: string }>(
    JOBS.customerPasswordReset,
    async ([job]) => {
      if (!job) return;
      await notifications.passwordReset(job.data.customerId, job.data.token);
      // Never log the token.
      log.info({ customerId: job.data.customerId }, 'customer.password-reset processed');
    },
  );

  await boss.work<{ variantId: string }>(JOBS.backInStock, async ([job]) => {
    if (!job) return;
    await notifications.backInStock(job.data.variantId);
    log.info(job.data, 'stock.back-in-stock processed');
  });

  await boss.work<{ requestId: string; kind: CustomEmailKind }>(
    JOBS.customRequestEmail,
    async ([job]) => {
      if (!job) return;
      await notifications.customRequest(job.data.requestId, job.data.kind);
      log.info(job.data, 'custom-request.email processed');
    },
  );
}
