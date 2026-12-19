import { z } from 'zod';

export const CUSTOMER_SORTS = ['recent', 'spend', 'orders'] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number];

export const listCustomersSchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  sort: z.enum(CUSTOMER_SORTS).default('recent'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListCustomersQuery = z.infer<typeof listCustomersSchema>;

/**
 * Digits to look for in stored phones ("+383 44 …"). A local number typed
 * with its leading 0 ("044 …") drops the 0 so it still matches.
 */
export function phoneDigits(q: string): string | undefined {
  const digits = q.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= 4 ? digits : undefined;
}
