import pino from 'pino';
import { loadConfig } from './config/env.js';
import { createPrismaClient } from './db/client.js';
import { JOBS, startBoss } from './jobs/queue.js';

/**
 * Background worker tier, deployed separately from the API so slow work
 * (emails, SMS/WhatsApp, PDF invoices, courier sync) never slows checkout.
 * Run 2+ replicas: pg-boss hands each job to exactly one worker.
 */
const config = loadConfig();
const log = pino({ level: config.LOG_LEVEL });
const prisma = createPrismaClient(config.DATABASE_URL, { max: 5 });
const boss = await startBoss(config.DATABASE_URL);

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

log.info('worker started');

async function shutdown() {
  await boss.stop({ graceful: true });
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
