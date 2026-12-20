import { randomInt } from 'node:crypto';
import { z } from 'zod';

/**
 * One key per phone however it was typed: digits only, "00" international
 * prefix dropped, and a local Kosovo number ("044 …") given its 383 prefix.
 * The migration that backfilled Order.customerPhoneKey uses the same rule.
 */
export function phoneKey(phone: string): string {
  const d = phone.replace(/\D/g, '');
  if (d.startsWith('00')) return d.slice(2);
  if (d.startsWith('0')) return `383${d.slice(1)}`;
  return d;
}

// No 0/O, 1/I/L: codes get read aloud and typed from SMS.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

/** "ROS-7KQ2MXPA": 31^8 ≈ 8.5e11 combinations, from a CSPRNG. */
export function generateRewardCode(): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += ALPHABET[randomInt(ALPHABET.length)];
  return `ROS-${s}`;
}

export const listLoyaltySchema = z.strictObject({
  filter: z.enum(['suggested', 'all']).default('suggested'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListLoyaltyQuery = z.infer<typeof listLoyaltySchema>;

export const createRewardSchema = z
  .strictObject({
    phoneKey: z.string().regex(/^[0-9]{6,20}$/),
    type: z.enum(['PERCENT', 'FIXED']),
    value: z.number().int().min(1).max(100_000_00),
    validDays: z.number().int().min(1).max(365).default(30),
    sendEmail: z.boolean().default(false),
  })
  .refine((v) => v.type !== 'PERCENT' || v.value <= 100, {
    path: ['value'],
    message: 'A percentage must be between 1 and 100',
  });
export type CreateRewardInput = z.infer<typeof createRewardSchema>;
