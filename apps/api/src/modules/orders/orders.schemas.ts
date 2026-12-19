import { z } from 'zod';

export const MAX_QTY_PER_LINE = 10;
export const MAX_LINES = 50;

const trimmed = (max: number) => z.string().trim().min(1).max(max);

export const checkoutBodySchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        variantId: z.uuid(),
        quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
      }),
    )
    .min(1)
    .max(MAX_LINES),
  paymentMethod: z.enum(['COD', 'CARD_POS']),
  customer: z.strictObject({
    name: trimmed(120),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ]{6,20}$/, 'Invalid phone number'),
    email: z.email().max(254).optional(),
    address: trimmed(300),
    city: trimmed(100),
  }),
});

export type CheckoutBody = z.infer<typeof checkoutBodySchema>;

export interface OrderLine {
  variantId: string;
  quantity: number;
}

/** Combine duplicate variants and sort by id (stable lock order). */
export function mergeLines(lines: OrderLine[]): OrderLine[] {
  const totals = new Map<string, number>();
  for (const { variantId, quantity } of lines) {
    totals.set(variantId, (totals.get(variantId) ?? 0) + quantity);
  }
  return [...totals.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([variantId, quantity]) => ({ variantId, quantity }));
}

export function formatOrderNumber(n: number): string {
  return `RKS-${n}`;
}
