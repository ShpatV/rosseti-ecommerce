import { z } from 'zod';

export const MAX_DELIVERY_FEE_CENTS = 100_00;
export const MAX_FREE_DELIVERY_FROM_CENTS = 100_000_00;
export const DEFAULT_LOYALTY_MIN_ORDERS = 3;

const deliveryDays = z.number().int().min(0).max(60).nullable().optional();

/** Shop settings (PUT). Money in integer euro cents; a missing loyalty value keeps the current one. */
export const updateSettingsSchema = z.strictObject({
  deliveryFeeCents: z.number().int().min(0).max(MAX_DELIVERY_FEE_CENTS),
  /** 0 = no free-delivery threshold. */
  freeDeliveryFromCents: z.number().int().min(0).max(MAX_FREE_DELIVERY_FROM_CENTS),
  /** Orders a customer needs before the admin is told to reward them. */
  loyaltyMinOrders: z.number().int().min(1).max(100).optional(),
  /** Units at or below which a size shows "only a few left". */
  lowStockThreshold: z.number().int().min(1).max(50).optional(),
  codEnabled: z.boolean().optional(),
  cardOnDeliveryEnabled: z.boolean().optional(),
  /** Usual delivery time in working days; null = not shown to shoppers. */
  deliveryDaysMin: deliveryDays,
  deliveryDaysMax: deliveryDays,
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export interface Settings {
  deliveryFeeCents: number;
  freeDeliveryFromCents: number;
  loyaltyMinOrders: number;
  lowStockThreshold: number;
  codEnabled: boolean;
  cardOnDeliveryEnabled: boolean;
  deliveryDaysMin: number | null;
  deliveryDaysMax: number | null;
}

export const DEFAULT_LOW_STOCK_THRESHOLD = 3;

/** Defaults for the settings row, from env where the env has a value. */
export const settingsDefaults = (env: {
  DELIVERY_FEE_CENTS: number;
  FREE_DELIVERY_FROM_CENTS: number;
}): Settings => ({
  deliveryFeeCents: env.DELIVERY_FEE_CENTS,
  freeDeliveryFromCents: env.FREE_DELIVERY_FROM_CENTS,
  loyaltyMinOrders: DEFAULT_LOYALTY_MIN_ORDERS,
  lowStockThreshold: DEFAULT_LOW_STOCK_THRESHOLD,
  codEnabled: true,
  cardOnDeliveryEnabled: true,
  deliveryDaysMin: null,
  deliveryDaysMax: null,
});

export interface StoreSettings extends Settings {
  /** null while the env defaults are in use. */
  updatedAt: Date | null;
}

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => v || null)
    .nullable()
    .optional();
const httpUrl = z
  .url({ protocol: /^https?$/ })
  .max(300)
  .nullable()
  .optional();

/** Shop details shown in emails, invoices and the storefront footer. */
export const shopProfileSchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  address: optText(200),
  city: optText(100),
  /** Opening hours as shown to shoppers, e.g. "10:00 – 22:00". */
  hours: optText(60),
  phone: optText(40),
  email: z.email().max(254).nullable().optional(),
  /** Kosovo NUI / VAT number, printed on invoices. */
  vatNumber: optText(40),
  /** Business registration number (NRB). */
  businessNumber: optText(40),
  website: httpUrl,
  instagram: httpUrl,
  facebook: httpUrl,
  /** International number; shows an "Ask on WhatsApp" link on product pages. */
  whatsapp: z
    .string()
    .trim()
    .regex(/^\+[\d ]{8,20}$/, 'Start with + and the country code, e.g. +383 44 123 456')
    .nullable()
    .optional(),
});
export type ShopProfileInput = z.infer<typeof shopProfileSchema>;

/** Shop alert emails. No recipient = the address in SHOP_NOTIFY_EMAIL. */
export const alertSettingsSchema = z.strictObject({
  notifyEmail: z.email().max(254).nullable().default(null),
  /** "New order RKS-…" email to the shop on every order. */
  newOrderEmail: z.boolean().default(true),
  /** Morning email listing sold-out and low sizes (only when there are any). */
  stockDigest: z.boolean().default(true),
});
export type AlertSettings = z.infer<typeof alertSettingsSchema>;
export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  notifyEmail: null,
  newOrderEmail: true,
  stockDigest: true,
};
