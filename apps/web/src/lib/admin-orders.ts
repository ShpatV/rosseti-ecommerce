import type { OrderStatus, PaymentStatus } from './admin-api';

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'New (card)',
  CONFIRMED: 'New',
  PAID: 'Paid',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

/** Button text for moving an order to a status. */
export const ACTION_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: 'Mark as awaiting payment',
  CONFIRMED: 'Confirm order',
  PAID: 'Mark as paid',
  SHIPPED: 'Mark as shipped',
  DELIVERED: 'Mark as delivered',
  CANCELLED: 'Cancel order',
};

export const PAYMENT_LABELS = { COD: 'Cash on delivery', CARD_POS: 'Card on delivery' } as const;

export type OrderGroup = 'open' | 'shipped' | 'delivered' | 'cancelled';

export const ORDER_GROUPS: { id: OrderGroup | 'all'; label: string; statuses: OrderStatus[] }[] = [
  { id: 'open', label: 'To ship', statuses: ['PENDING_PAYMENT', 'CONFIRMED', 'PAID'] },
  { id: 'shipped', label: 'Shipped', statuses: ['SHIPPED'] },
  { id: 'delivered', label: 'Delivered', statuses: ['DELIVERED'] },
  { id: 'cancelled', label: 'Cancelled', statuses: ['CANCELLED'] },
  {
    id: 'all',
    label: 'All',
    statuses: ['PENDING_PAYMENT', 'CONFIRMED', 'PAID', 'SHIPPED', 'DELIVERED', 'CANCELLED'],
  },
];

/** "+383 44 123 456" -> "tel:+38344123456". */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Europe/Belgrade',
});

/** Shop-local time (Kosovo), same on server and browser. */
export const formatDateTime = (iso: string) => dateTime.format(new Date(iso));

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  AWAITING: 'Awaiting payment',
  ATTEMPTING: 'Card in progress',
  FAILED: 'Payment failed',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
  CANCELLED: 'Not charged',
};

export const PAYMENT_STATUS_ORDER: PaymentStatus[] = [
  'AWAITING',
  'ATTEMPTING',
  'FAILED',
  'PAID',
  'REFUNDED',
  'CANCELLED',
];

/** Same rules as the API: what staff can record next. */
export const PAYMENT_NEXT: Record<
  PaymentStatus,
  ('ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED')[]
> = {
  AWAITING: ['PAID', 'ATTEMPTING', 'FAILED'],
  ATTEMPTING: ['PAID', 'FAILED'],
  FAILED: ['PAID', 'ATTEMPTING', 'FAILED'],
  PAID: ['REFUNDED'],
  REFUNDED: [],
  CANCELLED: [],
};

export const METHOD_LABELS = {
  COD: 'Cash on delivery',
  CARD_POS: 'Card on delivery',
  CARD_ONLINE: 'Card online',
} as const;
