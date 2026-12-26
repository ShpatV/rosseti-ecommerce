import type { PrismaClient } from '../../db/client.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import { BadRequestError } from '../../lib/errors.js';
import type { DeliveryPolicy, PaymentMethod } from '../orders/orders.schemas.js';
import type { SettingsRepository, SettingsSection } from './settings.repository.js';
import {
  alertSettingsSchema,
  DEFAULT_ALERT_SETTINGS,
  shopProfileSchema,
  type AlertSettings,
  type Settings,
  type ShopProfileInput,
  type StoreSettings,
  type UpdateSettingsInput,
} from './settings.schemas.js';
import {
  assistantSettingsSchema,
  DEFAULT_ASSISTANT_SETTINGS,
  type AssistantSettings,
} from '../assistant/assistant.schemas.js';
import { DEFAULT_INVOICE_SETTINGS, type InvoiceSettings } from '../invoices/invoice-template.js';
import { invoiceSettingsSchema, type InvoiceSettingsInput } from '../invoices/invoice.schemas.js';
import {
  DEFAULT_EMAIL_LOOK,
  emailLookSchema,
  type EmailLookSettings,
} from '../email-templates/email-templates.schemas.js';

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

  async paymentMethods(): Promise<PaymentMethod[]> {
    const s = await this.get();
    return [
      ...(s.codEnabled ? (['COD'] as const) : []),
      ...(s.cardOnDeliveryEnabled ? (['CARD_POS'] as const) : []),
    ];
  }

  async lowStockThreshold(): Promise<number> {
    return (await this.get()).lowStockThreshold;
  }

  /** What the checkout page needs, in one cacheable read. */
  async checkout() {
    const s = await this.get();
    return {
      feeCents: s.deliveryFeeCents,
      freeFromCents: s.freeDeliveryFromCents,
      paymentMethods: await this.paymentMethods(),
      deliveryDays:
        s.deliveryDaysMin === null || s.deliveryDaysMax === null
          ? null
          : { min: s.deliveryDaysMin, max: s.deliveryDaysMax },
    };
  }

  async delivery(): Promise<DeliveryPolicy> {
    const s = await this.get();
    return { feeCents: s.deliveryFeeCents, freeFromCents: s.freeDeliveryFromCents };
  }

  update(actor: Actor, input: UpdateSettingsInput): Promise<StoreSettings> {
    return this.prisma.$transaction(async (tx) => {
      const current = (await this.repo.findForUpdate(tx)) ?? this.defaults;
      const next: Settings = { ...current, ...input };
      if (!next.codEnabled && !next.cardOnDeliveryEnabled) {
        throw new BadRequestError('Keep at least one payment method switched on.');
      }
      const { deliveryDaysMin: min, deliveryDaysMax: max } = next;
      if ((min === null) !== (max === null) || (min !== null && max !== null && min > max)) {
        throw new BadRequestError('Enter the shortest and the longest delivery time in days.');
      }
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

  /** null until an admin fills in the shop details. */
  async shop(): Promise<ShopProfileInput | null> {
    const raw = await this.repo.findSection(this.prisma, 'shopProfile');
    const parsed = shopProfileSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  }

  /** Shown to shoppers. Until the admin fills in the details, the shop's known public ones. */
  async publicShop(): Promise<ShopProfileInput> {
    return (
      (await this.shop()) ?? {
        name: 'Rosseti',
        address: 'Albi Mall, Kati III',
        city: 'Prishtinë',
        instagram: 'https://www.instagram.com/rosseti.ks/',
      }
    );
  }

  /** The chat assistant is off until an admin switches it on. */
  async assistant(): Promise<AssistantSettings> {
    const raw = await this.repo.findSection(this.prisma, 'assistant');
    const parsed = assistantSettingsSchema.safeParse(raw);
    return parsed.success ? parsed.data : DEFAULT_ASSISTANT_SETTINGS;
  }

  saveAssistant(actor: Actor, input: AssistantSettings) {
    return this.saveSection(actor, 'assistant', input, 'settings.assistant');
  }

  async emailLook(): Promise<EmailLookSettings> {
    const raw = await this.repo.findSection(this.prisma, 'emailLook');
    const parsed = emailLookSchema.safeParse(raw);
    return parsed.success ? parsed.data : DEFAULT_EMAIL_LOOK;
  }

  async invoiceSettings(): Promise<InvoiceSettings> {
    const raw = await this.repo.findSection(this.prisma, 'invoiceSettings');
    const parsed = invoiceSettingsSchema.safeParse(raw ?? {});
    return parsed.success ? parsed.data : DEFAULT_INVOICE_SETTINGS;
  }

  saveInvoiceSettings(actor: Actor, input: InvoiceSettingsInput) {
    return this.saveSection(actor, 'invoiceSettings', input, 'settings.invoice');
  }

  async alertSettings(): Promise<AlertSettings> {
    const raw = await this.repo.findSection(this.prisma, 'alertSettings');
    const parsed = alertSettingsSchema.safeParse(raw ?? {});
    return parsed.success ? parsed.data : DEFAULT_ALERT_SETTINGS;
  }

  saveAlertSettings(actor: Actor, input: AlertSettings) {
    return this.saveSection(actor, 'alertSettings', input, 'settings.alerts');
  }

  saveShop(actor: Actor, input: ShopProfileInput) {
    return this.saveSection(actor, 'shopProfile', input, 'settings.shop');
  }

  saveEmailLook(actor: Actor, input: EmailLookSettings) {
    return this.saveSection(actor, 'emailLook', input, 'email.look');
  }

  private saveSection<T extends object>(
    actor: Actor,
    field: SettingsSection,
    value: T,
    action: string,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      const current = (await this.repo.findForUpdate(tx)) ?? this.defaults;
      const clean = JSON.parse(JSON.stringify(value));
      await this.repo.saveSection(tx, field, clean, current);
      await this.audit.record(tx, {
        actorId: actor.id,
        action,
        entity: 'StoreSettings',
        entityId: '1',
        data: clean,
      });
      return value;
    });
  }
}
