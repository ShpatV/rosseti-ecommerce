import type { Locale } from '@/i18n/config';
import { api } from './api';
import { localName } from './localized';
import { cartReducer, emptyCart, type Cart } from './cart';

/** sessionStorage key for the confirmation page (survives a refresh, not a new tab). */
export const LAST_ORDER_KEY = 'rks_last_order';

export type PaymentMethod = 'COD' | 'CARD_POS';

export interface QuoteLine {
  variantId: string;
  slug: string;
  name: string;
  nameSq?: string | null;
  size: string;
  color: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  wasUnitPriceCents?: number | null;
  available: boolean;
  lowStock: boolean;
}

export type PromotionErrorReason =
  'NOT_FOUND' | 'NOT_STARTED' | 'EXPIRED' | 'USED_UP' | 'MIN_SUBTOTAL' | 'NOT_ELIGIBLE';

export interface Quote {
  lines: QuoteLine[];
  unavailable: string[];
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotion: {
    code: string;
    type: 'PERCENT' | 'FIXED';
    value: number;
    description: string | null;
  } | null;
  promotionError: PromotionErrorReason | null;
  /** 0 = no free-delivery threshold. Optional for older API responses. */
  freeDeliveryFromCents?: number;
}

export interface PlacedOrder {
  id: string;
  orderNumber: string;
  status: 'CONFIRMED' | 'PENDING_PAYMENT';
  paymentMethod: PaymentMethod;
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
}

export interface CheckoutFormValues {
  name: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  paymentMethod: PaymentMethod;
}

export type FieldError = 'required' | 'phone' | 'email';

const toItems = (cart: Cart) =>
  cart.lines.map((l) => ({ variantId: l.variantId, quantity: l.quantity }));

export interface CheckoutOptions {
  feeCents: number;
  /** 0 = no free-delivery threshold. */
  freeFromCents: number;
  paymentMethods: PaymentMethod[];
  /** Usual delivery time in working days; null until the shop sets it. */
  deliveryDays?: { min: number; max: number } | null;
}

/** Delivery prices and the payment methods offered right now (CDN-cached). */
export const checkoutOptions = () => api<CheckoutOptions>('/v1/settings/checkout');

export const quoteCart = (cart: Cart, code?: string | null) =>
  api<Quote>('/v1/cart/quote', {
    method: 'POST',
    body: JSON.stringify({ items: toItems(cart), ...(code ? { code } : {}) }),
  });

export function placeOrder(
  cart: Cart,
  form: CheckoutFormValues,
  idempotencyKey: string,
  code?: string | null,
  locale: Locale = 'en',
) {
  const email = form.email.trim();
  return api<PlacedOrder>('/v1/orders', {
    method: 'POST',
    body: JSON.stringify({
      idempotencyKey,
      items: toItems(cart),
      ...(code ? { code } : {}),
      paymentMethod: form.paymentMethod,
      locale,
      customer: {
        name: form.name.trim(),
        phone: form.phone.trim(),
        ...(email ? { email } : {}),
        address: form.address.trim(),
        city: form.city.trim(),
      },
    }),
  });
}

/**
 * Brings the browser bag in line with the server: current names and prices,
 * items no longer for sale removed. Returns what changed so the UI can say so.
 */
export function applyQuote(cart: Cart, quote: Quote, locale: Locale = 'en') {
  const byId = new Map(quote.lines.map((l) => [l.variantId, l]));
  const notices = {
    priceChanged: [] as string[],
    soldOut: [] as string[],
    removed: [] as string[],
  };
  let next = emptyCart;
  for (const line of cart.lines) {
    const q = byId.get(line.variantId);
    if (!q) {
      notices.removed.push(localName(line.name, line.nameSq, locale));
      continue;
    }
    if (q.unitPriceCents !== line.priceCents) notices.priceChanged.push(line.variantId);
    if (!q.available) notices.soldOut.push(line.variantId);
    next = cartReducer(next, {
      type: 'add',
      quantity: line.quantity,
      item: {
        variantId: line.variantId,
        name: q.name,
        ...(q.nameSq ? { nameSq: q.nameSq } : {}),
        size: q.size,
        color: q.color,
        priceCents: q.unitPriceCents,
        ...(q.wasUnitPriceCents ? { wasPriceCents: q.wasUnitPriceCents } : {}),
        imageUrl: q.imageUrl ?? undefined,
        slug: q.slug,
      },
    });
  }
  return { cart: next, notices };
}

const PHONE = /^\+?[0-9 ]{6,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the API's checkout validation so shoppers see problems before submitting. */
export function validateCheckoutForm(v: CheckoutFormValues): Partial<Record<string, FieldError>> {
  const errors: Partial<Record<string, FieldError>> = {};
  if (!v.name.trim()) errors.name = 'required';
  if (!v.phone.trim()) errors.phone = 'required';
  else if (!PHONE.test(v.phone.trim())) errors.phone = 'phone';
  if (v.email.trim() && !EMAIL.test(v.email.trim())) errors.email = 'email';
  if (!v.address.trim()) errors.address = 'required';
  if (!v.city.trim()) errors.city = 'required';
  return errors;
}

/** Main Kosovo towns, offered as suggestions in the city field. */
export const KOSOVO_CITIES = [
  'Prishtinë',
  'Prizren',
  'Pejë',
  'Gjakovë',
  'Ferizaj',
  'Gjilan',
  'Mitrovicë',
  'Podujevë',
  'Vushtrri',
  'Suharekë',
  'Rahovec',
  'Fushë Kosovë',
  'Lipjan',
  'Drenas',
  'Malishevë',
  'Skenderaj',
  'Kamenicë',
  'Viti',
  'Deçan',
  'Istog',
  'Klinë',
  'Dragash',
  'Kaçanik',
  'Shtime',
  'Obiliq',
];
