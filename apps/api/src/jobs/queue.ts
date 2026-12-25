import { PgBoss, fromPrisma } from 'pg-boss';
import type { TransactionClient } from '../db/client.js';

export const JOBS = {
  orderCreated: 'order.created',
  orderStatusChanged: 'order.status-changed',
  loyaltyReward: 'loyalty.reward',
  emailTest: 'email.test',
  stockDigest: 'stock.digest',
  customerWelcome: 'customer.welcome',
  customerPasswordReset: 'customer.password-reset',
  backInStock: 'stock.back-in-stock',
  customRequestEmail: 'custom-request.email',
} as const;

export type JobName = (typeof JOBS)[keyof typeof JOBS];

/**
 * Publishes background jobs. `publish` takes the current transaction so the job
 * is written in the same commit as the order (transactional outbox): if the
 * order rolls back, the job never exists; if it commits, the job is guaranteed.
 */
export interface JobPublisher {
  publish(tx: TransactionClient | unknown, name: JobName | string, data: object): Promise<void>;
}

/** pg-boss keeps its queue tables inside PostgreSQL, so no Redis is needed. */
export class PgBossPublisher implements JobPublisher {
  constructor(private readonly boss: PgBoss) {}

  async publish(tx: TransactionClient, name: string, data: object): Promise<void> {
    await this.boss.send(name, data, {
      db: fromPrisma(tx),
      retryLimit: 5,
      retryBackoff: true,
    });
  }
}

export async function startBoss(connectionString: string): Promise<PgBoss> {
  // The schema is installed by `pnpm db:provision` (migrator role); the runtime
  // role cannot run DDL, so it never migrates.
  const boss = new PgBoss({
    connectionString,
    schema: 'pgboss',
    migrate: false,
    createSchema: false,
  });
  boss.on('error', (err) => console.error('[pg-boss]', err));
  await boss.start();
  for (const name of Object.values(JOBS)) await boss.createQueue(name);
  return boss;
}
