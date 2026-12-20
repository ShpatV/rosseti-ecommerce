import { z } from 'zod';
import { editVersion, hasChanges } from '../../lib/validation.js';

export type PromotionType = 'PERCENT' | 'FIXED';

export type PromotionErrorReason =
  'NOT_FOUND' | 'NOT_STARTED' | 'EXPIRED' | 'USED_UP' | 'MIN_SUBTOTAL' | 'NOT_ELIGIBLE';

/** Codes are case-insensitive for shoppers and stored uppercase. */
export const normalizeCode = (code: string) => code.trim().toUpperCase();

/** Discount in cents for a subtotal. Never more than the subtotal; percentages round down. */
export function discountFor(p: { type: PromotionType; value: number }, subtotalCents: number) {
  const raw = p.type === 'PERCENT' ? Math.floor((subtotalCents * p.value) / 100) : p.value;
  return Math.max(0, Math.min(raw, subtotalCents));
}

/** A code as typed by a shopper (validated loosely; lookup decides). */
export const shopperCode = z.string().trim().min(1).max(40);

const code = z
  .string()
  .transform(normalizeCode)
  .pipe(z.string().regex(/^[A-Z0-9_-]{2,40}$/, 'Use 2-40 letters, numbers, dash or underscore'));

const dateTime = z.iso.datetime({ offset: true }).transform((v) => new Date(v));

const window = <T extends { startsAt?: Date | null; endsAt?: Date | null }>(v: T) =>
  !v.startsAt || !v.endsAt || v.startsAt < v.endsAt;

const fields = {
  description: z.string().trim().max(200).nullable().optional(),
  minSubtotalCents: z.number().int().min(0).max(10_000_000).optional(),
  maxRedemptions: z.number().int().min(1).max(1_000_000).nullable().optional(),
  active: z.boolean().optional(),
  startsAt: dateTime.nullable().optional(),
  endsAt: dateTime.nullable().optional(),
};

export const createPromotionSchema = z
  .strictObject({
    code,
    type: z.enum(['PERCENT', 'FIXED']),
    value: z.number().int().min(1).max(10_000_000),
    ...fields,
  })
  .refine((v) => v.type !== 'PERCENT' || v.value <= 100, {
    path: ['value'],
    message: 'A percentage must be between 1 and 100',
  })
  .refine(window, { path: ['endsAt'], message: 'End must be after start' });

/** Code and type are fixed once created (orders refer to them); the rest can change. */
export const updatePromotionSchema = z
  .strictObject({ ...fields, version: editVersion })
  .refine(window, { path: ['endsAt'], message: 'End must be after start' })
  .refine(hasChanges, 'Nothing to update');

export type CreatePromotionInput = z.infer<typeof createPromotionSchema>;
export type UpdatePromotionInput = z.infer<typeof updatePromotionSchema>;
