import pino from 'pino';
import { loadConfig } from './config/env.js';
import { createPrismaClient } from './db/client.js';
import { startBoss } from './jobs/queue.js';
import { createNotificationService, registerJobHandlers } from './jobs/handlers.js';

/**
 * Optional standalone worker. Not needed by default: the API runs the same
 * handlers in-process (RUN_JOBS_IN_API=true). Use this only when background
 * work is heavy enough to deserve its own service.
 */
const config = loadConfig();
const log = pino({ level: config.LOG_LEVEL });
const prisma = createPrismaClient(config.DATABASE_URL, { max: 5 });
const boss = await startBoss(config.DATABASE_URL);
await registerJobHandlers(boss, createNotificationService(config, prisma, log), log);
log.info('worker started');

async function shutdown() {
  await boss.stop({ graceful: true });
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
