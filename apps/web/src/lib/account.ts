import { api } from './api';

export interface CustomerProfile {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  address: string | null;
  city: string | null;
}

export type CustomerOrderStatus =
  'PENDING_PAYMENT' | 'CONFIRMED' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export interface CustomerOrderSummary {
  id: string;
  orderNumber: string;
  status: CustomerOrderStatus;
  paymentMethod: 'COD' | 'CARD_POS';
  totalCents: number;
  createdAt: string;
  itemCount: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  status: CustomerOrderStatus;
  paymentMethod: 'COD' | 'CARD_POS';
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotionCode: string | null;
  shippingAddress: string;
  shippingCity: string;
  createdAt: string;
  items: {
    id: string;
    productName: string;
    productNameSq?: string | null;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
}

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export type TrackedPaymentStatus =
  'AWAITING' | 'ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED' | 'CANCELLED';

/** What a guest sees about an order: no name, address or contact details. */
export interface TrackedOrder {
  orderNumber: string;
  status: CustomerOrderStatus;
  paymentStatus: TrackedPaymentStatus;
  paymentMethod: 'COD' | 'CARD_POS';
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  shippingCity: string;
  createdAt: string;
  updatedAt: string;
  items: {
    productName: string;
    productNameSq?: string | null;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
}

export const trackOrder = (orderNumber: string, contact: string) =>
  api<TrackedOrder>('/v1/orders/track', { ...post({ orderNumber, contact }), cache: 'no-store' });

const STEP_ORDER = ['received', 'confirmed', 'shipped', 'delivered'] as const;
export type TrackStep = (typeof STEP_ORDER)[number];

/** Progress steps for an order; null for a cancelled one. */
export function trackSteps(status: CustomerOrderStatus) {
  if (status === 'CANCELLED') return null;
  const reached: Record<CustomerOrderStatus, number> = {
    PENDING_PAYMENT: 0,
    CONFIRMED: 1,
    PAID: 1,
    SHIPPED: 2,
    DELIVERED: 3,
    CANCELLED: -1,
  };
  const current = reached[status];
  return STEP_ORDER.map((step, i) => ({
    step,
    state: i < current ? 'done' : i === current ? 'current' : 'todo',
  })) as { step: TrackStep; state: 'done' | 'current' | 'todo' }[];
}

/** Shopper account calls; the HttpOnly rks_customer cookie rides along. */
export const accountApi = {
  login: (email: string, password: string) =>
    api<CustomerProfile>('/v1/auth/login', post({ email, password })),
  register: (body: {
    name: string;
    email: string;
    password: string;
    phone?: string;
    locale?: 'en' | 'sq';
  }) => api<CustomerProfile>('/v1/auth/register', post(body)),
  forgotPassword: (email: string) => api<{ ok: true }>('/v1/auth/password/forgot', post({ email })),
  resetPassword: (token: string, password: string) =>
    api<CustomerProfile>('/v1/auth/password/reset', post({ token, password })),
  logout: () => api<void>('/v1/auth/logout', post({})),
  /** Who is signed in, without a 401 for guests. */
  session: () =>
    api<{ customer: CustomerProfile | null }>('/v1/auth/session', { cache: 'no-store' }),
  me: () => api<CustomerProfile>('/v1/account/me', { cache: 'no-store' }),
  updateMe: (body: Partial<Omit<CustomerProfile, 'id' | 'email'>>) =>
    api<CustomerProfile>('/v1/account/me', { method: 'PATCH', body: JSON.stringify(body) }),
  orders: () => api<CustomerOrderSummary[]>('/v1/account/orders', { cache: 'no-store' }),
  order: (id: string) => api<CustomerOrder>(`/v1/account/orders/${id}`, { cache: 'no-store' }),
  invoice: (id: string) =>
    api<{ invoiceNumber: string; issuedAt: string; html: string }>(
      `/v1/account/orders/${id}/invoice`,
      { cache: 'no-store' },
    ),
};

/** Shoppers get an invoice once the goods are paid for. */
export const hasInvoice = (status: string) => status === 'DELIVERED' || status === 'PAID';

/** Where to go after signing in: only same-site paths, never another host. */
export function safeNext(next: string | null | undefined, fallback: string): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return fallback;
  }
  return next;
}

const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  sq: ['jan', 'shk', 'mar', 'pri', 'maj', 'qer', 'korr', 'gush', 'sht', 'tet', 'nën', 'dhj'],
};
// Numeric parts only: every browser has these, unlike Albanian month names.
const kosovoDay = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Belgrade',
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
});

/** "19 dhj 2026" / "19 Dec 2026", counted in Kosovo time. */
export function formatOrderDate(iso: string, locale: 'en' | 'sq') {
  const parts = Object.fromEntries(
    kosovoDay.formatToParts(new Date(iso)).map((p) => [p.type, p.value]),
  );
  return `${Number(parts.day)} ${MONTHS[locale][Number(parts.month) - 1]} ${parts.year}`;
}
