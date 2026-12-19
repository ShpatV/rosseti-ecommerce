import { buildApp } from './app.js';
import { loadConfig } from './config/env.js';
import { createPrismaClient } from './db/client.js';
import { bypassesRls } from './db/rls.js';
import { PgBossPublisher, startBoss } from './jobs/queue.js';
import { createNotificationService, registerJobHandlers } from './jobs/handlers.js';

const config = loadConfig();
const prisma = createPrismaClient(config.DATABASE_URL, { max: config.DATABASE_POOL_MAX });
const boss = await startBoss(config.DATABASE_URL);
const app = await buildApp({ config, prisma, jobs: new PgBossPublisher(boss) });
if (await bypassesRls(prisma)) {
  app.log.warn(
    'DATABASE_URL connects with a role that bypasses Row Level Security. Use rosseti_app outside local setup.',
  );
}
if (config.RUN_JOBS_IN_API)
  await registerJobHandlers(boss, createNotificationService(config, prisma, app.log), app.log);

// Graceful shutdown: stop taking traffic, finish in-flight requests, close pools.
// Lets rolling deploys replace replicas with zero dropped requests.
let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await boss.stop({ graceful: true });
  await prisma.$disconnect();
  process.exit(0);
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

await app.listen({ host: config.HOST, port: config.PORT });
