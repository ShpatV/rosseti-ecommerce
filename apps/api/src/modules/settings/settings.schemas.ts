import { z } from 'zod';

export const MAX_DELIVERY_FEE_CENTS = 100_00;
export const MAX_FREE_DELIVERY_FROM_CENTS = 100_000_00;
export const DEFAULT_LOYALTY_MIN_ORDERS = 3;

/** Shop settings (PUT). Money in integer euro cents; a missing loyalty value keeps the current one. */
export const updateSettingsSchema = z.strictObject({
  deliveryFeeCents: z.number().int().min(0).max(MAX_DELIVERY_FEE_CENTS),
  /** 0 = no free-delivery threshold. */
  freeDeliveryFromCents: z.number().int().min(0).max(MAX_FREE_DELIVERY_FROM_CENTS),
  /** Orders a customer needs before the admin is told to reward them. */
  loyaltyMinOrders: z.number().int().min(1).max(100).optional(),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export interface Settings {
  deliveryFeeCents: number;
  freeDeliveryFromCents: number;
  loyaltyMinOrders: number;
}

export interface StoreSettings extends Settings {
  /** null while the env defaults are in use. */
  updatedAt: Date | null;
}
