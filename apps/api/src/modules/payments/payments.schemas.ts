import { z } from 'zod';

export const PAYMENT_STATUSES = [
  'AWAITING',
  'ATTEMPTING',
  'FAILED',
  'PAID',
  'REFUNDED',
  'CANCELLED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethodName = 'COD' | 'CARD_POS' | 'CARD_ONLINE';

/** Where a payment can go next. A failed card can be retried; only paid money can be refunded. */
export const PAYMENT_TRANSITIONS: Record<PaymentStatus, PaymentStatus[]> = {
  AWAITING: ['ATTEMPTING', 'FAILED', 'PAID', 'CANCELLED'],
  ATTEMPTING: ['FAILED', 'PAID', 'CANCELLED'],
  FAILED: ['ATTEMPTING', 'FAILED', 'PAID', 'CANCELLED'],
  PAID: ['REFUNDED'],
  REFUNDED: [],
  CANCELLED: [],
};

/** Payment problems that must be settled before an order can be delivered. */
export const OPEN_PAYMENT_PROBLEMS: PaymentStatus[] = ['ATTEMPTING', 'FAILED'];

/** Older than this, an ATTEMPTING payment counts as stuck in the admin bell. */
export const STUCK_AFTER_MINUTES = 30;

const text = (max: number) => z.string().trim().min(1).max(max);

/** What staff record on an order (AWAITING and CANCELLED follow from the order itself). */
export const recordPaymentSchema = z
  .strictObject({
    status: z.enum(['ATTEMPTING', 'FAILED', 'PAID', 'REFUNDED']),
    amountCents: z.number().int().min(1).max(100_000_000).optional(),
    reason: text(300).optional(),
    reference: text(100).optional(),
  })
  .refine((v) => !['FAILED', 'REFUNDED'].includes(v.status) || v.reason, {
    message: 'Say why the payment failed or was refunded',
    path: ['reason'],
  });
export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

/** A normalised event from an online payment provider (after its signature is verified). */
export interface ProviderEvent {
  provider: string;
  /** The provider's event id: the same event is applied once. */
  eventId: string;
  orderId: string;
  status: 'ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED';
  amountCents: number;
  reference?: string;
  reason?: string;
}
