import type { PgBoss } from 'pg-boss';
import type { Logger } from 'pino';
import type { PrismaClient } from '../db/client.js';
import { JOBS } from './queue.js';

/**
 * Background job handlers. They run inside the API process by default
 * (RUN_JOBS_IN_API=true), so there is no extra service to pay for. If job
 * volume grows, run `node dist/worker.js` as its own service and set
 * RUN_JOBS_IN_API=false on the API. pg-boss hands each job to exactly one
 * process either way.
 */
export async function registerJobHandlers(
  boss: PgBoss,
  prisma: PrismaClient,
  log: Pick<Logger, 'info' | 'error'>,
): Promise<void> {
  await boss.work<{ orderId: string }>(JOBS.orderCreated, async ([job]) => {
    if (!job) return;
    const order = await prisma.order.findUnique({
      where: { id: job.data.orderId },
      select: { id: true, number: true, status: true },
    });
    if (!order) return;
    // TODO: send confirmation (email/SMS/WhatsApp), generate invoice, notify courier.
    log.info({ orderId: order.id, number: order.number }, 'order.created processed');
  });

  await boss.work<{ orderId: string; from: string; to: string }>(
    JOBS.orderStatusChanged,
    async ([job]) => {
      if (!job) return;
      // TODO: tell the customer (SMS/WhatsApp/email) that the order shipped or was cancelled.
      log.info(job.data, 'order.status-changed processed');
    },
  );
}
