import type { PrismaClient } from '../../db/client.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { DeliveryPolicy } from '../orders/orders.schemas.js';
import type { SettingsRepository } from './settings.repository.js';
import type { StoreSettings, UpdateSettingsInput } from './settings.schemas.js';

/**
 * Shop settings edited in the admin. Read fresh on every quote and checkout
 * (one primary-key lookup), so a change applies to the next bag immediately.
 */
export class SettingsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: SettingsRepository,
    private readonly audit: AuditRepository,
    private readonly defaults: UpdateSettingsInput,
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
      const before = (await this.repo.findForUpdate(tx)) ?? this.defaults;
      const saved = await this.repo.save(tx, input);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'settings.update',
        entity: 'StoreSettings',
        entityId: '1',
        data: {
          before: {
            deliveryFeeCents: before.deliveryFeeCents,
            freeDeliveryFromCents: before.freeDeliveryFromCents,
          },
          after: input,
        },
      });
      return saved;
    });
  }
}
