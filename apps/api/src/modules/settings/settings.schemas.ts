import { z } from 'zod';

export const MAX_DELIVERY_FEE_CENTS = 100_00;
export const MAX_FREE_DELIVERY_FROM_CENTS = 100_000_00;

/** Full replacement of the shop settings (PUT). Integer euro cents. */
export const updateSettingsSchema = z.strictObject({
  deliveryFeeCents: z.number().int().min(0).max(MAX_DELIVERY_FEE_CENTS),
  /** 0 = no free-delivery threshold. */
  freeDeliveryFromCents: z.number().int().min(0).max(MAX_FREE_DELIVERY_FROM_CENTS),
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

export interface StoreSettings extends UpdateSettingsInput {
  /** null while the env defaults are in use. */
  updatedAt: Date | null;
}
