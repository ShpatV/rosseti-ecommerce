import { z } from 'zod';

export const MAX_QTY_PER_LINE = 10;
export const MAX_LINES = 50;

const trimmed = (max: number) => z.string().trim().min(1).max(max);
const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ]{6,20}$/, 'Invalid phone number');

const itemsSchema = z
  .array(
    z.strictObject({
      variantId: z.uuid(),
      quantity: z.number().int().min(1).max(MAX_QTY_PER_LINE),
    }),
  )
  .min(1)
  .max(MAX_LINES);

export const quoteBodySchema = z.strictObject({
  items: itemsSchema,
  code: z.string().trim().min(1).max(40).optional(),
  /** Checkout phone when known, so personal codes can be checked early. */
  phone: phone.optional(),
});

export const checkoutBodySchema = z.strictObject({
  /** Generated once per checkout attempt by the client; a retry returns the same order. */
  idempotencyKey: z.uuid().optional(),
  items: itemsSchema,
  /** Discount code as typed by the shopper. */
  code: z.string().trim().min(1).max(40).optional(),
  paymentMethod: z.enum(['COD', 'CARD_POS']),
  /** Storefront language, so emails reach the shopper in it. */
  locale: z.enum(['en', 'sq']).optional(),
  customer: z.strictObject({
    name: trimmed(120),
    phone,
    email: z.email().max(254).optional(),
    address: trimmed(300),
    city: trimmed(100),
  }),
});

export type CheckoutBody = z.infer<typeof checkoutBodySchema>;
export type QuoteBody = z.infer<typeof quoteBodySchema>;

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

export interface DeliveryPolicy {
  feeCents: number;
  /** 0 = no free-delivery threshold. */
  freeFromCents: number;
}

export const NO_DELIVERY_FEE: DeliveryPolicy = { feeCents: 0, freeFromCents: 0 };

export type PaymentMethod = 'COD' | 'CARD_POS';

/** Where checkout reads the current policy from (admin settings in the app). */
export interface DeliveryPolicySource {
  delivery(): Promise<DeliveryPolicy>;
  /** Methods shoppers may choose; all when not provided. */
  paymentMethods?(): Promise<PaymentMethod[]>;
  lowStockThreshold?(): Promise<number>;
}

export const fixedDelivery = (policy: DeliveryPolicy): DeliveryPolicySource => ({
  delivery: async () => policy,
});

/** Delivery charge for a bag subtotal. An empty bag costs nothing. */
export function deliveryFor(subtotalCents: number, policy: DeliveryPolicy): number {
  if (subtotalCents <= 0 || policy.feeCents === 0) return 0;
  if (policy.freeFromCents > 0 && subtotalCents >= policy.freeFromCents) return 0;
  return policy.feeCents;
}

/** Guest tracking: the order number plus the phone or email given at checkout. */
export const trackOrderSchema = z.strictObject({
  orderNumber: z
    .string()
    .trim()
    .regex(/^(rks-?)?\d{1,9}$/i, 'Use the order number from your confirmation, e.g. RKS-10001')
    .transform((s) => Number(s.replace(/\D/g, ''))),
  contact: z
    .string()
    .trim()
    .min(5)
    .max(254)
    .refine((s) => s.includes('@') || s.replace(/\D/g, '').length >= 8, 'Enter a phone or email'),
});
export type TrackOrderInput = z.infer<typeof trackOrderSchema>;
