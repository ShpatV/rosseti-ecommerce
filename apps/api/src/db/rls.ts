import type { PrismaClient, TransactionClient } from './client.js';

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

/**
 * True when this connection skips Row Level Security: a superuser, a role with
 * BYPASSRLS, or the owner of the tables (policies are not FORCEd on owners).
 * The API should run as the least-privilege rosseti_app role instead.
 */
export async function bypassesRls(prisma: PrismaClient): Promise<boolean> {
  const [row] = await prisma.$queryRaw<{ bypass: boolean }[]>`
    SELECT (r.rolsuper OR r.rolbypassrls OR c.relowner = r.oid) AS bypass
    FROM pg_roles r, pg_class c
    WHERE r.rolname = current_user AND c.oid = '"Order"'::regclass`;
  return row?.bypass ?? false;
}
