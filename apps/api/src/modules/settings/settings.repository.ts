import type { PrismaClient, TransactionClient } from '../../db/client.js';
import type { Settings } from './settings.schemas.js';

const SINGLETON = 1;
const select = {
  deliveryFeeCents: true,
  freeDeliveryFromCents: true,
  loyaltyMinOrders: true,
  updatedAt: true,
} as const;

export class SettingsRepository {
  find(db: PrismaClient | TransactionClient) {
    return db.storeSettings.findUnique({ where: { id: SINGLETON }, select });
  }

  /** Locks the row (if any) so concurrent saves audit a correct "before". */
  async findForUpdate(tx: TransactionClient) {
    const rows = await tx.$queryRaw<Settings[]>`
      SELECT "deliveryFeeCents", "freeDeliveryFromCents", "loyaltyMinOrders" FROM "StoreSettings" WHERE id = ${SINGLETON} FOR UPDATE`;
    return rows[0] ?? null;
  }

  save(tx: TransactionClient, data: Settings) {
    return tx.storeSettings.upsert({
      where: { id: SINGLETON },
      create: { id: SINGLETON, ...data },
      update: data,
      select,
    });
  }
}
