import type { AdminCustomOptions, AdminCustomRequest, AdminCustomSummary } from './admin-custom';
import type { CustomStatus } from './custom-made';
import { api as baseApi, ApiError, apiUrl } from './api';
import type { Fit } from './catalog';

/** What to tell staff: the server's own words when they are about the input. */
export const messageOf = (err: unknown, fallback: string) =>
  err instanceof ApiError && err.status < 500 ? err.message : fallback;

type MutationListener = (path: string) => void;
const mutationListeners = new Set<MutationListener>();
/** Called after every successful admin write (anything but GET), with its path. */
export function onAdminMutation(listener: MutationListener) {
  mutationListeners.add(listener);
  return () => mutationListeners.delete(listener);
}

/** Every admin call; a save tells the cache what changed. */
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const result = await baseApi<T>(path, init);
  const method = init?.method?.toUpperCase();
  if (method && method !== 'GET') for (const l of mutationListeners) l(path);
  return result;
}

export type ProductStatus = 'DRAFT' | 'ACTIVE' | 'ARCHIVED';

export interface AlertFeed {
  unread: number;
  seenAt: string | null;
  orders: {
    id: string;
    number: string;
    status: OrderStatus;
    customerName: string;
    totalCents: number;
    createdAt: string;
    unread: boolean;
  }[];
  stock: {
    low: number;
    out: number;
    threshold: number;
    items: {
      variantId: string;
      productId: string;
      productName: string;
      size: string;
      color: string;
      sku: string;
      stockQty: number;
    }[];
  };
  loyalty: { suggested: number };
  payments: { failed: number; stuck: number };
  /** Custom-made requests waiting for a price. */
  custom?: { waiting: number };
}

export interface AlertSettings {
  notifyEmail: string | null;
  newOrderEmail: boolean;
  stockDigest: boolean;
}

export interface TeamMember {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  active: boolean;
  lastLoginAt: string | null;
  locked: boolean;
  createdAt: string;
}

export type InfoPageSlug = 'about' | 'delivery' | 'returns' | 'size-guide' | 'privacy' | 'terms';

export interface AdminInfoPage {
  slug: InfoPageSlug;
  titleEn: string;
  titleSq: string;
  bodyEn: string;
  bodySq: string;
  published: boolean;
  /** 0 while the built-in text is showing. */
  version: number;
  edited: boolean;
  updatedAt: string | null;
}

export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

export interface AdminVariant {
  id: string;
  /** Optimistic lock: send back with every edit. */
  version: number;
  sku: string;
  size: string;
  color: string;
  stockQty: number;
  priceCents: number | null;
}

export interface AdminProduct {
  id: string;
  /** Optimistic lock: send back with every edit. */
  version: number;
  slug: string;
  name: string;
  description: string | null;
  details: string | null;
  nameSq: string | null;
  descriptionSq: string | null;
  detailsSq: string | null;
  priceCents: number;
  /** null = no sale. The dates are optional limits. */
  salePriceCents: number | null;
  saleStartsAt: string | null;
  saleEndsAt: string | null;
  fit: Fit | null;
  modelHeightCm: number | null;
  modelSize: string | null;
  /** "Complete the look", in display order. */
  look: { id: string; name: string; status: ProductStatus }[];
  status: ProductStatus;
  category: { id: string; slug: string; name: string } | null;
  /** `color` ties a photo to one variant colour; null = shown for all. */
  images: { id: string; url: string; alt: string; color: string | null; position: number }[];
  variants: AdminVariant[];
  totalStock: number;
  updatedAt: string;
}

export type ReviewStatus = 'PENDING' | 'APPROVED' | 'HIDDEN';
export interface AdminReview {
  id: string;
  rating: number;
  body: string | null;
  authorName: string;
  status: ReviewStatus;
  createdAt: string;
  product: { id: string; name: string };
}

export interface AdminBanner {
  id: string;
  /** Optimistic lock: send back with every edit. */
  version: number;
  placement: 'HERO' | 'PROMO' | 'ANNOUNCEMENT';
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  alt: string | null;
  titleSq: string | null;
  subtitleSq: string | null;
  ctaLabelSq: string | null;
  altSq: string | null;
  focusX: number;
  focusY: number;
  active: boolean;
  sortOrder: number;
  startsAt: string | null;
  endsAt: string | null;
}

export type HomeSectionKey =
  'HERO' | 'CATEGORY_RIBBON' | 'SERVICES' | 'NEW_IN' | 'CATEGORY_TILES' | 'FEATURED' | 'PROMO';
export interface AdminHomeSection {
  key: HomeSectionKey;
  enabled: boolean;
  titleEn: string | null;
  titleSq: string | null;
}
export interface AdminHomeLayout {
  /** 0 until the first save. Optimistic lock: send back with the save. */
  version: number;
  sections: AdminHomeSection[];
}

export interface AdminCategory {
  id: string;
  /** Optimistic lock: send back with every edit. */
  version: number;
  slug: string;
  name: string;
  /** Shown under /sq; empty falls back to the English name. */
  nameSq: string | null;
  parentId: string | null;
  sortOrder: number;
  imageUrl: string | null;
}

export type OrderStatus =
  'PENDING_PAYMENT' | 'CONFIRMED' | 'PAID' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';

export type PaymentStatus =
  'AWAITING' | 'ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED' | 'CANCELLED';

export interface PaymentRecord {
  id: string;
  status: PaymentStatus;
  method: 'COD' | 'CARD_POS' | 'CARD_ONLINE';
  amountCents: number;
  reason: string | null;
  reference: string | null;
  provider: string | null;
  actor: string | null;
  createdAt: string;
}

export interface AdminOrderSummary {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'COD' | 'CARD_POS';
  totalCents: number;
  customerName: string;
  customerPhone: string;
  shippingCity: string;
  itemCount: number;
  createdAt: string;
  paymentStatus: PaymentStatus;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: 'COD' | 'CARD_POS';
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotionCode?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  shippingCity: string;
  createdAt: string;
  updatedAt: string;
  items: {
    id: string;
    variantId: string;
    productName: string;
    sku: string;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
  paymentStatus: PaymentStatus;
  paidAt: string | null;
  payments: PaymentRecord[];
  nextStatuses: OrderStatus[];
  history: {
    from: OrderStatus | null;
    to: OrderStatus | null;
    note: string | null;
    actor: string | null;
    at: string;
  }[];
}

export interface InventoryRow {
  id: string;
  sku: string;
  size: string;
  color: string;
  stockQty: number;
  productId: string;
  productName: string;
  productStatus: ProductStatus;
  /** Customers waiting for an email when this size is back. */
  waiting: number;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
}

export interface AdminPromotion {
  id: string;
  /** Optimistic lock: send back with every edit. */
  version: number;
  code: string;
  description: string | null;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minSubtotalCents: number;
  maxRedemptions: number | null;
  redemptionCount: number;
  active: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DateRange {
  from: string;
  to: string;
}

export interface SalesReportData {
  range: DateRange;
  totals: {
    revenueCents: number;
    orders: number;
    averageOrderCents: number;
    units: number;
    discountCents: number;
    cancelledOrders: number;
  };
  previous: { revenueCents: number; orders: number };
  daily: { date: string; revenueCents: number; orders: number }[];
  topProducts: { productId: string; name: string; units: number; revenueCents: number }[];
  byPayment: { method: 'COD' | 'CARD_POS'; orders: number; revenueCents: number }[];
  byCity: { city: string; orders: number; revenueCents: number }[];
}

/** One heatmap row: views per period, in the order of `periods`. */
export interface InterestRow {
  id: string | null;
  name: string;
  views: number[];
  total: number;
}

export interface InterestData {
  periods: DateRange[];
  totalViews: number;
  previousViews: number;
  products: InterestRow[];
  categories: InterestRow[];
  /** Seven weekdays from Monday, each with 24 hours (Kosovo time). */
  hours: number[][];
}

export interface Operations {
  toShip: number;
  shipped: number;
  ordersToday: number;
  lowStock: number;
  outOfStock: number;
}

export interface LoyaltyReward {
  id: string;
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  createdAt: string;
  endsAt: string | null;
  redeemed: boolean;
}

export interface LoyaltyRow {
  phoneKey: string;
  name: string;
  phone: string;
  email: string | null;
  customerId: string | null;
  orderCount: number;
  spentCents: number;
  lastOrderAt: string;
  ordersSinceReward: number;
  suggested: boolean;
  reward: LoyaltyReward | null;
}

export interface LoyaltyPage extends Paged<LoyaltyRow> {
  suggestedCount: number;
  minOrders: number;
}

export interface CreatedReward {
  id: string;
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  endsAt: string | null;
  email: string | null;
  emailQueued: boolean;
  /** Ready to paste into SMS / Viber / WhatsApp. */
  message: string;
}

export type CustomerEmailKind =
  | 'ORDER_CONFIRMATION'
  | 'ORDER_SHIPPED'
  | 'ORDER_DELIVERED'
  | 'ORDER_CANCELLED'
  | 'LOYALTY_REWARD'
  | 'WELCOME'
  | 'PASSWORD_RESET'
  | 'BACK_IN_STOCK';
export type EmailDesign = 'classic' | 'minimal' | 'bold';

export interface EmailLook {
  design: EmailDesign;
  accentColor: string;
  footerNote: string | null;
  disabled: CustomerEmailKind[];
}

export interface EmailTemplate {
  kind: CustomerEmailKind;
  locale: 'en' | 'sq';
  subject: string;
  body: string;
  custom: boolean;
  placeholders: string[];
}

export interface ShopProfile {
  name: string;
  address?: string | null;
  city?: string | null;
  hours?: string | null;
  phone?: string | null;
  email?: string | null;
  vatNumber?: string | null;
  businessNumber?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  whatsapp?: string | null;
}

export type InvoiceField =
  | 'logo'
  | 'shopAddress'
  | 'shopContact'
  | 'vatNumber'
  | 'businessNumber'
  | 'customerPhone'
  | 'customerEmail'
  | 'sku'
  | 'variant'
  | 'paymentMethod'
  | 'orderNumber'
  | 'vatBreakdown'
  | 'signatures';

export interface InvoiceSettings {
  template: 'classic' | 'modern' | 'compact';
  language: 'sq' | 'en' | 'customer';
  accentColor: string;
  prefix: string;
  vatRatePercent: number;
  footerText: string | null;
  show: Record<InvoiceField, boolean>;
}

export interface StoreSettings {
  deliveryFeeCents: number;
  /** 0 = no free-delivery threshold. */
  freeDeliveryFromCents: number;
  loyaltyMinOrders: number;
  lowStockThreshold: number;
  codEnabled: boolean;
  cardOnDeliveryEnabled: boolean;
  /** Both null = no delivery time shown. */
  deliveryDaysMin: number | null;
  deliveryDaysMax: number | null;
  /** null while the server's defaults are in use. */
  updatedAt: string | null;
}

export const json = (method: string, body: unknown): RequestInit => ({
  method,
  body: JSON.stringify(body),
});

/** Browser-side calls to the admin API; the HttpOnly cookie rides along. */
export interface AdminCustomerSummary {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  city: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  hasAccount: boolean;
  orderCount: number;
  spentCents: number;
  lastOrderAt: string | null;
}

export interface AdminCustomer extends Omit<AdminCustomerSummary, 'lastOrderAt'> {
  address: string | null;
  averageOrderCents: number;
  orders: {
    id: string;
    orderNumber: string;
    status: OrderStatus;
    paymentMethod: 'COD' | 'CARD_POS';
    totalCents: number;
    createdAt: string;
    itemCount: number;
  }[];
}

/** Custom header the API requires on uploads (a cross-site form cannot send it). */
export const UPLOAD_HEADER = 'x-rks-upload';

/** Uploads one product photo. The API checks, cleans and resizes it. */
export async function uploadProductImage(file: File): Promise<{
  url: string;
  width: number;
  height: number;
  /** File size before and after compression. */
  originalBytes?: number;
  bytes?: number;
}> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(apiUrl('/v1/admin/uploads/images'), {
    method: 'POST',
    body: form,
    credentials: 'include',
    headers: { accept: 'application/json', [UPLOAD_HEADER]: '1' },
  });
  const body = await res.json().catch(() => undefined);
  if (!res.ok) {
    throw new ApiError(
      res.status,
      body?.code ?? 'UNKNOWN',
      body?.message ?? res.statusText,
      body ?? {},
    );
  }
  return body;
}

export const adminApi = {
  login: (email: string, password: string) =>
    api<StaffProfile>('/v1/admin/auth/login', json('POST', { email, password })),
  logout: () => api<void>('/v1/admin/auth/logout', json('POST', {})),
  me: () => api<StaffProfile>('/v1/admin/auth/me', { cache: 'no-store' }),

  listProducts: (params: URLSearchParams) =>
    api<{ items: AdminProduct[]; total: number; page: number; totalPages: number }>(
      `/v1/admin/products?${params}`,
      { cache: 'no-store' },
    ),
  getProduct: (id: string) => api<AdminProduct>(`/v1/admin/products/${id}`, { cache: 'no-store' }),
  createProduct: (body: unknown) => api<AdminProduct>('/v1/admin/products', json('POST', body)),
  /** `version` is the one the editor loaded; a stale one fails with STALE_EDIT. */
  updateProduct: (id: string, version: number, body: object) =>
    api<AdminProduct>(`/v1/admin/products/${id}`, json('PATCH', { ...body, version })),
  archiveProduct: (id: string) => api<void>(`/v1/admin/products/${id}`, { method: 'DELETE' }),
  addVariant: (productId: string, body: unknown) =>
    api<AdminVariant>(`/v1/admin/products/${productId}/variants`, json('POST', body)),
  adjustStock: (variantId: string, delta: number, reason: string) =>
    api<AdminVariant>(
      `/v1/admin/variants/${variantId}/stock-adjustments`,
      json('POST', { delta, reason }),
    ),

  listCustom: (params: URLSearchParams) =>
    api<Paged<AdminCustomSummary> & { counts: Record<CustomStatus, number> }>(
      `/v1/admin/custom-made/requests?${params}`,
      { cache: 'no-store' },
    ),
  getCustom: (id: string) =>
    api<AdminCustomRequest>(`/v1/admin/custom-made/requests/${id}`, { cache: 'no-store' }),
  /** `body.version` is the one on screen; a stale one is refused. */
  updateCustom: (
    id: string,
    body: {
      version: number;
      measurements?: AdminCustomRequest['measurements'];
      staffNote?: string | null;
    },
  ) => api<AdminCustomRequest>(`/v1/admin/custom-made/requests/${id}`, json('PATCH', body)),
  priceCustom: (
    id: string,
    body: { version: number; priceCents: number; depositCents: number; message?: string },
  ) => api<AdminCustomRequest>(`/v1/admin/custom-made/requests/${id}/price`, json('PUT', body)),
  moveCustom: (id: string, body: { version: number; status: CustomStatus; note?: string }) =>
    api<AdminCustomRequest>(`/v1/admin/custom-made/requests/${id}/status`, json('POST', body)),
  deleteCustom: (id: string) =>
    api<void>(`/v1/admin/custom-made/requests/${id}`, { method: 'DELETE' }),
  getCustomOptions: () =>
    api<AdminCustomOptions>('/v1/admin/custom-made/options', { cache: 'no-store' }),
  saveCustomOptions: (body: AdminCustomOptions) =>
    api<AdminCustomOptions>('/v1/admin/custom-made/options', json('PUT', body)),

  listOrders: (params: URLSearchParams) =>
    api<
      Paged<AdminOrderSummary> & {
        counts: Record<OrderStatus, number>;
        paymentCounts: Record<PaymentStatus, number>;
      }
    >(`/v1/admin/orders?${params}`, { cache: 'no-store' }),
  recordPayment: (
    id: string,
    body: {
      status: 'ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED';
      amountCents?: number;
      reason?: string;
      reference?: string;
    },
  ) => api<AdminOrder>(`/v1/admin/orders/${id}/payments`, json('POST', body)),
  getOrder: (id: string) => api<AdminOrder>(`/v1/admin/orders/${id}`, { cache: 'no-store' }),
  changeOrderStatus: (id: string, status: OrderStatus, note?: string) =>
    api<AdminOrder>(
      `/v1/admin/orders/${id}/status`,
      json('POST', note ? { status, note } : { status }),
    ),
  listInventory: (params: URLSearchParams) =>
    api<
      Paged<InventoryRow> & { counts: { all: number; low: number; out: number; wanted: number } }
    >(`/v1/admin/inventory?${params}`, { cache: 'no-store' }),

  listCustomers: (params: URLSearchParams) =>
    api<Paged<AdminCustomerSummary>>(`/v1/admin/customers?${params}`, { cache: 'no-store' }),
  getCustomer: (id: string) =>
    api<AdminCustomer>(`/v1/admin/customers/${id}`, { cache: 'no-store' }),

  /** Same percentage off a category (with its sub-categories), or the whole shop. */
  startSale: (body: {
    percent: number;
    categoryId?: string;
    startsAt: string | null;
    endsAt: string | null;
  }) => api<{ count: number }>('/v1/admin/sales', json('POST', body)),
  endSale: (categoryId?: string) =>
    api<{ count: number }>(
      `/v1/admin/sales${categoryId ? `?${new URLSearchParams({ categoryId })}` : ''}`,
      { method: 'DELETE' },
    ),

  listReviews: (params: URLSearchParams) =>
    api<Paged<AdminReview> & { counts: Record<ReviewStatus, number> }>(
      `/v1/admin/reviews?${params}`,
      { cache: 'no-store' },
    ),
  moderateReview: (id: string, status: 'APPROVED' | 'HIDDEN') =>
    api<unknown>(`/v1/admin/reviews/${id}`, json('PATCH', { status })),

  listPromotions: () => api<AdminPromotion[]>('/v1/admin/promotions', { cache: 'no-store' }),
  createPromotion: (body: unknown) =>
    api<AdminPromotion>('/v1/admin/promotions', json('POST', body)),
  /** `version` is the one the editor loaded; a stale one fails with STALE_EDIT. */
  updatePromotion: (id: string, version: number, body: object) =>
    api<AdminPromotion>(`/v1/admin/promotions/${id}`, json('PATCH', { ...body, version })),

  listLoyalty: (params: URLSearchParams) =>
    api<LoyaltyPage>(`/v1/admin/loyalty?${params}`, { cache: 'no-store' }),
  createReward: (body: {
    phoneKey: string;
    type: 'PERCENT' | 'FIXED';
    value: number;
    validDays: number;
    sendEmail: boolean;
  }) => api<CreatedReward>('/v1/admin/loyalty/rewards', json('POST', body)),

  emailOverview: () =>
    api<{ look: EmailLook; templates: EmailTemplate[] }>('/v1/admin/emails', {
      cache: 'no-store',
    }),
  saveEmailLook: (look: EmailLook) => api<EmailLook>('/v1/admin/emails/look', json('PUT', look)),
  saveEmailTemplate: (
    kind: CustomerEmailKind,
    locale: 'en' | 'sq',
    body: { subject: string; body: string },
  ) => api<EmailTemplate>(`/v1/admin/emails/templates/${kind}/${locale}`, json('PUT', body)),
  resetEmailTemplate: (kind: CustomerEmailKind, locale: 'en' | 'sq') =>
    api<void>(`/v1/admin/emails/templates/${kind}/${locale}`, { method: 'DELETE' }),
  previewEmail: (body: {
    kind: CustomerEmailKind;
    locale: 'en' | 'sq';
    subject?: string;
    body?: string;
    look?: { design: EmailDesign; accentColor: string; footerNote?: string | null };
  }) => api<{ subject: string; html: string }>('/v1/admin/emails/preview', json('POST', body)),
  sendTestEmail: (kind: CustomerEmailKind, locale: 'en' | 'sq') =>
    api<{ to: string }>('/v1/admin/emails/test', json('POST', { kind, locale })),
  listPages: () => api<AdminInfoPage[]>('/v1/admin/pages', { cache: 'no-store' }),
  page: (slug: string) => api<AdminInfoPage>(`/v1/admin/pages/${slug}`, { cache: 'no-store' }),
  savePage: (slug: string, body: Omit<AdminInfoPage, 'slug' | 'edited' | 'updatedAt'>) =>
    api<AdminInfoPage>(`/v1/admin/pages/${slug}`, json('PUT', body)),

  listTeam: () => api<TeamMember[]>('/v1/admin/staff', { cache: 'no-store' }),
  addTeamMember: (body: {
    name: string;
    email: string;
    role: 'ADMIN' | 'STAFF';
    password: string;
  }) => api<TeamMember>('/v1/admin/staff', json('POST', body)),
  updateTeamMember: (
    id: string,
    body: Partial<{ name: string; role: 'ADMIN' | 'STAFF'; active: boolean }>,
  ) => api<TeamMember>(`/v1/admin/staff/${id}`, json('PATCH', body)),
  setTeamPassword: (id: string, password: string) =>
    api<void>(`/v1/admin/staff/${id}/password`, json('POST', { password })),
  changeOwnPassword: (currentPassword: string, newPassword: string) =>
    api<void>('/v1/admin/auth/password', json('POST', { currentPassword, newPassword })),

  alerts: () => api<AlertFeed>('/v1/admin/alerts', { cache: 'no-store' }),
  markAlertsSeen: () => api<{ seenAt: string }>('/v1/admin/alerts/seen', json('POST', {})),
  getAlertSettings: () => api<AlertSettings>('/v1/admin/settings/alerts', { cache: 'no-store' }),
  saveAlertSettings: (body: AlertSettings) =>
    api<AlertSettings>('/v1/admin/settings/alerts', json('PUT', body)),

  getShopProfile: () => api<ShopProfile | null>('/v1/admin/settings/shop', { cache: 'no-store' }),
  saveShopProfile: (body: ShopProfile) =>
    api<ShopProfile>('/v1/admin/settings/shop', json('PUT', body)),

  getInvoice: (orderId: string) =>
    api<{ invoiceNumber: string; issuedAt: string; html: string }>(
      `/v1/admin/orders/${orderId}/invoice`,
      { cache: 'no-store' },
    ),
  getInvoiceSettings: () =>
    api<InvoiceSettings>('/v1/admin/settings/invoice', { cache: 'no-store' }),
  saveInvoiceSettings: (body: InvoiceSettings) =>
    api<InvoiceSettings>('/v1/admin/settings/invoice', json('PUT', body)),
  previewInvoice: (body: InvoiceSettings) =>
    api<{ html: string }>('/v1/admin/invoices/preview', json('POST', body)),

  getSettings: () => api<StoreSettings>('/v1/admin/settings', { cache: 'no-store' }),
  saveSettings: (
    body: Partial<
      Pick<
        StoreSettings,
        | 'loyaltyMinOrders'
        | 'lowStockThreshold'
        | 'codEnabled'
        | 'cardOnDeliveryEnabled'
        | 'deliveryDaysMin'
        | 'deliveryDaysMax'
      >
    > &
      Pick<StoreSettings, 'deliveryFeeCents' | 'freeDeliveryFromCents'>,
  ) => api<StoreSettings>('/v1/admin/settings', json('PUT', body)),

  salesReport: (r: DateRange) =>
    api<SalesReportData>(`/v1/admin/reports/sales?${new URLSearchParams({ ...r })}`, {
      cache: 'no-store',
    }),
  interestReport: (r: DateRange) =>
    api<InterestData>(`/v1/admin/reports/interest?${new URLSearchParams({ ...r })}`, {
      cache: 'no-store',
    }),
  operations: () => api<Operations>('/v1/admin/reports/operations', { cache: 'no-store' }),

  listCategories: () => api<AdminCategory[]>('/v1/admin/categories', { cache: 'no-store' }),
  createCategory: (body: unknown) => api<AdminCategory>('/v1/admin/categories', json('POST', body)),
  /** `version` is the one the editor loaded; a stale one fails with STALE_EDIT. */
  updateCategory: (id: string, version: number, body: object) =>
    api<AdminCategory>(`/v1/admin/categories/${id}`, json('PATCH', { ...body, version })),
  deleteCategory: (id: string) => api<void>(`/v1/admin/categories/${id}`, { method: 'DELETE' }),

  getHome: () => api<AdminHomeLayout>('/v1/admin/home', { cache: 'no-store' }),
  saveHome: (version: number, sections: AdminHomeSection[]) =>
    api<AdminHomeLayout>('/v1/admin/home', json('PUT', { version, sections })),

  listBanners: () => api<AdminBanner[]>('/v1/admin/banners', { cache: 'no-store' }),
  createBanner: (body: unknown) => api<AdminBanner>('/v1/admin/banners', json('POST', body)),
  /** `version` is the one the editor loaded; a stale one fails with STALE_EDIT. */
  updateBanner: (id: string, version: number, body: object) =>
    api<AdminBanner>(`/v1/admin/banners/${id}`, json('PATCH', { ...body, version })),
  deleteBanner: (id: string) => api<void>(`/v1/admin/banners/${id}`, { method: 'DELETE' }),
};
