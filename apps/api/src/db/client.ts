import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.js';

export { PrismaClient };
export type { Prisma } from '../generated/prisma/client.js';

/** Interactive-transaction client, as passed to `prisma.$transaction(async (tx) => ...)`. */
export type TransactionClient = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

export function createPrismaClient(
  connectionString: string,
  pool: { max?: number } = {},
): PrismaClient {
  const adapter = new PrismaPg({ connectionString, max: pool.max ?? 10 });
  return new PrismaClient({ adapter });
}
