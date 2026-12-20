import { PAYMENT_STATUSES } from '../payments/payments.schemas.js';
import { z } from 'zod';

export const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PAID',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/**
 * Order lifecycle. Payment is collected on delivery (cash or card terminal),
 * so DELIVERED means paid. Cancelling before delivery puts the stock back.
 */
export const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ['CONFIRMED', 'SHIPPED', 'CANCELLED'],
  CONFIRMED: ['SHIPPED', 'CANCELLED'],
  PAID: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

/** Tabs in the admin: orders waiting to go out, on the way, done, cancelled. */
export const ORDER_GROUPS = {
  open: ['PENDING_PAYMENT', 'CONFIRMED', 'PAID'],
  shipped: ['SHIPPED'],
  delivered: ['DELIVERED'],
  cancelled: ['CANCELLED'],
} as const satisfies Record<string, readonly OrderStatus[]>;

export const listOrdersSchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  status: z.enum(ORDER_STATUSES).optional(),
  group: z.enum(['open', 'shipped', 'delivered', 'cancelled']).optional(),
  payment: z.enum(PAYMENT_STATUSES).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
export type ListOrdersQuery = z.infer<typeof listOrdersSchema>;

export const changeStatusSchema = z.strictObject({
  status: z.enum(ORDER_STATUSES),
  note: z.string().trim().max(500).optional(),
});

export const listInventorySchema = z.strictObject({
  q: z.string().trim().max(100).optional(),
  filter: z.enum(['all', 'low', 'out', 'wanted']).default('all'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});
export type ListInventoryQuery = z.infer<typeof listInventorySchema>;

/** "RKS-10001", "rks10001" or "10001" -> 10001. */
export function parseOrderNumber(q: string): number | undefined {
  const m = /^(?:rks-?)?(\d{1,9})$/i.exec(q.trim());
  return m ? Number(m[1]) : undefined;
}
