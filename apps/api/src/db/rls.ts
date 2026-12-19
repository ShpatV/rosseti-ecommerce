import type { TransactionClient } from './client.js';

export type RlsRole = 'customer' | 'staff' | 'admin' | 'system';

export interface RlsContext {
  role: RlsRole;
  customerId?: string;
}

/**
 * Sets the Row Level Security context for the current transaction only
 * (set_config(..., true) == SET LOCAL), so it can never leak to another
 * request that later reuses the pooled connection.
 */
export async function setRlsContext(tx: TransactionClient, ctx: RlsContext): Promise<void> {
  await tx.$queryRaw`SELECT set_config('app.role', ${ctx.role}, true), set_config('app.customer_id', ${ctx.customerId ?? ''}, true)`;
}
