import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import { InStockError, NotFoundError } from '../../lib/errors.js';
import type { StockAlertsRepository } from './stock-alerts.repository.js';
import type { SubscribeInput } from './stock-alerts.schemas.js';

/** Queues back-in-stock emails after stock goes up. Runs inside the caller's transaction. */
export interface RestockNotifier {
  afterRestock(tx: TransactionClient, variantIds: string[]): Promise<void>;
}

/** "Email me when it's back" sign-ups, and the restock hook that triggers the email. */
export class StockAlertsService implements RestockNotifier {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: StockAlertsRepository,
    private readonly jobs: JobPublisher,
  ) {}

  subscribe(input: SubscribeInput): Promise<void> {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'system' });
      const v = await this.repo.variant(tx, input.variantId);
      if (!v || v.product.status !== 'ACTIVE') throw new NotFoundError('Size not found');
      if (v.stockQty > 0) throw new InStockError();
      await this.repo.upsert(tx, input);
    });
  }

  /** One job per restocked size that someone is waiting for (same commit as the stock). */
  async afterRestock(tx: TransactionClient, variantIds: string[]): Promise<void> {
    for (const variantId of await this.repo.restockedWithWaiting(tx, variantIds)) {
      await this.jobs.publish(tx, JOBS.backInStock, { variantId });
    }
  }
}
