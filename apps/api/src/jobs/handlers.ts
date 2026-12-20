import type { PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { AppConfig } from '../config/env.js';
import type { PrismaClient } from '../db/client.js';
import { LogMailer, SmtpMailer } from '../modules/notifications/mailer.js';
import { NotificationService } from '../modules/notifications/notification.service.js';
import { JOBS } from './queue.js';

type Log = Pick<Logger, 'info' | 'error'>;

export function createNotificationService(
  config: Pick<AppConfig, 'SMTP_URL' | 'MAIL_FROM' | 'SHOP_URL' | 'SHOP_NOTIFY_EMAIL'>,
  prisma: PrismaClient,
  log: Log,
): NotificationService {
  const mailer = config.SMTP_URL
    ? new SmtpMailer(config.SMTP_URL, config.MAIL_FROM)
    : new LogMailer(log);
  return new NotificationService(prisma, mailer, {
    shopUrl: config.SHOP_URL,
    shopEmail: config.SHOP_NOTIFY_EMAIL,
  });
}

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
}
