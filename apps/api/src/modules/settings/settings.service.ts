import type { PrismaClient } from '../../db/client.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { DeliveryPolicy } from '../orders/orders.schemas.js';
import type { SettingsRepository } from './settings.repository.js';
import type { Settings, StoreSettings, UpdateSettingsInput } from './settings.schemas.js';

/**
 * Shop settings edited in the admin. Read fresh on every quote and checkout
 * (one primary-key lookup), so a change applies to the next bag immediately.
 */
export class SettingsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: SettingsRepository,
    private readonly audit: AuditRepository,
    private readonly defaults: Settings,
  ) {}

  async get(): Promise<StoreSettings> {
    const row = await this.repo.find(this.prisma);
    return row ?? { ...this.defaults, updatedAt: null };
  }

  async delivery(): Promise<DeliveryPolicy> {
    const s = await this.get();
    return { feeCents: s.deliveryFeeCents, freeFromCents: s.freeDeliveryFromCents };
  }

  update(actor: Actor, input: UpdateSettingsInput): Promise<StoreSettings> {
    return this.prisma.$transaction(async (tx) => {
      const current = (await this.repo.findForUpdate(tx)) ?? this.defaults;
      const next: Settings = { ...current, ...input };
      const saved = await this.repo.save(tx, next);
      const keys = Object.keys(input) as (keyof Settings)[];
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'settings.update',
        entity: 'StoreSettings',
        entityId: '1',
        data: {
          before: Object.fromEntries(keys.map((k) => [k, current[k]])),
          after: Object.fromEntries(keys.map((k) => [k, next[k]])),
        },
      });
      return saved;
    });
  }
}
