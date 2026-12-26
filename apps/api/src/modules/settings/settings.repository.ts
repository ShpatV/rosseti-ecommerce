import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';
import type { Settings } from './settings.schemas.js';

/** JSON columns of the settings row, one per admin form. */
export type SettingsSection =
  'shopProfile' | 'emailLook' | 'invoiceSettings' | 'alertSettings' | 'assistant';

const SINGLETON = 1;
const select = {
  deliveryFeeCents: true,
  freeDeliveryFromCents: true,
  loyaltyMinOrders: true,
  lowStockThreshold: true,
  codEnabled: true,
  cardOnDeliveryEnabled: true,
  deliveryDaysMin: true,
  deliveryDaysMax: true,
  updatedAt: true,
} as const;

export class SettingsRepository {
  find(db: PrismaClient | TransactionClient) {
    return db.storeSettings.findUnique({ where: { id: SINGLETON }, select });
  }

  /** Locks the row (if any) so concurrent saves audit a correct "before". */
  async findForUpdate(tx: TransactionClient) {
    const rows = await tx.$queryRaw<Settings[]>`
      SELECT "deliveryFeeCents", "freeDeliveryFromCents", "loyaltyMinOrders",
             "lowStockThreshold", "codEnabled", "cardOnDeliveryEnabled",
             "deliveryDaysMin", "deliveryDaysMax" FROM "StoreSettings" WHERE id = ${SINGLETON} FOR UPDATE`;
    return rows[0] ?? null;
  }

  /** One JSON section (shop profile, email look) of the settings row. */
  async findSection(db: PrismaClient | TransactionClient, field: SettingsSection) {
    const row = await db.storeSettings.findUnique({
      where: { id: SINGLETON },
      select: { [field]: true } as Record<typeof field, true>,
    });
    return (row as Record<string, unknown> | null)?.[field] ?? null;
  }

  saveSection(
    tx: TransactionClient,
    field: SettingsSection,
    value: Prisma.InputJsonValue,
    defaults: Settings,
  ) {
    return tx.storeSettings.upsert({
      where: { id: SINGLETON },
      create: { id: SINGLETON, ...defaults, [field]: value },
      update: { [field]: value },
      select: { id: true },
    });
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
