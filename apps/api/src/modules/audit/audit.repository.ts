import type { Prisma, TransactionClient } from '../../db/client.js';

export interface AuditEntry {
  actorId: string | null;
  action: string;
  entity: string;
  entityId: string;
  data?: Prisma.InputJsonValue;
}

/** Written in the same transaction as the change it describes. Append-only. */
export class AuditRepository {
  async record(tx: TransactionClient, entry: AuditEntry): Promise<void> {
    await tx.auditLog.create({ data: entry });
  }
}
