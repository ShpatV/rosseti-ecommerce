/**
 * Printable invoice (A4, or A5 for "compact"). Self-contained HTML with inline
 * CSS, so it prints the same from the admin, the account page or a saved file.
 * Every value from shoppers, staff or settings is escaped.
 */
import { colorName } from '../../lib/color-names.js';
import { localName } from '../../lib/localized.js';
import { formatEuros, type Locale } from '../notifications/templates.js';

export const INVOICE_TEMPLATES = ['classic', 'modern', 'compact'] as const;
export type InvoiceTemplate = (typeof INVOICE_TEMPLATES)[number];

export const INVOICE_FIELDS = [
  'logo',
  'shopAddress',
  'shopContact',
  'vatNumber',
  'businessNumber',
  'customerPhone',
  'customerEmail',
  'sku',
  'variant',
  'paymentMethod',
  'orderNumber',
  'vatBreakdown',
  'signatures',
] as const;
export type InvoiceField = (typeof INVOICE_FIELDS)[number];

export interface InvoiceSettings {
  template: InvoiceTemplate;
  /** 'customer' = the language the shopper checked out in. */
  language: Locale | 'customer';
  accentColor: string;
  prefix: string;
  /** VAT included in prices, shown as a breakdown when `show.vatBreakdown`. */
  vatRatePercent: number;
  footerText: string | null;
  show: Record<InvoiceField, boolean>;
}

export const DEFAULT_INVOICE_SETTINGS: InvoiceSettings = {
  template: 'classic',
  language: 'sq',
  accentColor: '#141414',
  prefix: 'INV-',
  vatRatePercent: 0,
  footerText: null,
  show: {
    logo: true,
    shopAddress: true,
    shopContact: true,
    vatNumber: true,
    businessNumber: true,
    customerPhone: true,
    customerEmail: true,
    sku: true,
    variant: true,
    paymentMethod: true,
    orderNumber: true,
    vatBreakdown: false,
    signatures: true,
  },
};

export interface InvoiceShop {
  name: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  vatNumber?: string | null;
  businessNumber?: string | null;
}

export interface InvoiceData {
  invoiceNumber: number;
  issuedAt: Date;
  orderNumber: string;
  orderDate: Date;
  /** Checkout language, used when the invoice language is 'customer'. */
  locale?: Locale;
  status: string;
  paymentMethod: 'COD' | 'CARD_POS';
  customer: {
    name: string;
    phone: string;
    email: string | null;
    address: string;
    city: string;
  };
  items: {
    productName: string;
    productNameSq?: string | null;
    sku: string;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotionCode: string | null;
}

const LABELS = {
  sq: {
    title: 'Faturë',
    number: 'Nr.',
    date: 'Data',
    order: 'Porosia',
    seller: 'Shitësi',
    buyer: 'Blerësi',
    item: 'Artikulli',
    sku: 'Kodi',
    qty: 'Sasia',
    price: 'Çmimi',
    amount: 'Vlera',
    subtotal: 'Nëntotali',
    discount: 'Zbritja',
    delivery: 'Dërgesa',
    free: 'Falas',
    total: 'Totali',
    payment: 'Pagesa',
    methods: { COD: 'Para në dorëzim', CARD_POS: 'Kartelë në dorëzim' },
    vat: 'Përfshirë TVSH {rate}%',
    cancelled: 'ANULUAR',
    sellerSign: 'Nënshkrimi i shitësit',
    buyerSign: 'Nënshkrimi i blerësit',
    phone: 'Tel.',
  },
  en: {
    title: 'Invoice',
    number: 'No.',
    date: 'Date',
    order: 'Order',
    seller: 'Seller',
    buyer: 'Bill to',
    item: 'Item',
    sku: 'SKU',
    qty: 'Qty',
    price: 'Price',
    amount: 'Amount',
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery: 'Delivery',
    free: 'Free',
    total: 'Total',
    payment: 'Payment',
    methods: { COD: 'Cash on delivery', CARD_POS: 'Card on delivery' },
    vat: 'Incl. VAT {rate}%',
    cancelled: 'CANCELLED',
    sellerSign: 'Signature (seller)',
    buyerSign: 'Signature (buyer)',
    phone: 'Tel.',
  },
} as const;

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
const HEX = /^#[0-9a-fA-F]{6}$/;

/** "20.12.2026" in Kosovo time. */
const date = (d: Date) => {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
};

/** "INV-2026-00042": prefix, year of issue (Kosovo time), 5-digit sequence. */
export function formatInvoiceNumber(prefix: string, n: number, issuedAt: Date) {
  const year = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    year: 'numeric',
  }).format(issuedAt);
  return `${prefix}${year}-${String(n).padStart(5, '0')}`;
}

/** VAT contained in a VAT-inclusive amount, rounded to the cent. */
export const includedVat = (grossCents: number, ratePercent: number) =>
  Math.round((grossCents * ratePercent) / (100 + ratePercent));

const STYLES: Record<InvoiceTemplate, (accent: string) => string> = {
  classic: (a) => `
@page { size: A4; margin: 18mm; }
body { font-family: Georgia, 'Times New Roman', serif; color: #141414; margin: 0; }
.sheet { max-width: 760px; margin: 0 auto; padding: 32px; border-top: 4px solid ${a}; }
.head { text-align: center; margin-bottom: 28px; }
.brand { font-size: 26px; letter-spacing: 8px; font-weight: 600; }
h1 { font-size: 20px; font-weight: 400; letter-spacing: 2px; text-transform: uppercase; margin: 18px 0 4px; color: ${a}; }
table.lines th { border-bottom: 1px solid #141414; }
table.lines td { border-bottom: 1px solid #e6e2da; }
.total td { border-top: 2px solid ${a}; }`,
  modern: (a) => `
@page { size: A4; margin: 16mm; }
body { font-family: Helvetica, Arial, sans-serif; color: #141414; margin: 0; }
.sheet { max-width: 780px; margin: 0 auto; padding: 32px; }
.head { display: flex; justify-content: space-between; align-items: flex-start; border-left: 8px solid ${a}; padding-left: 16px; margin-bottom: 28px; }
.brand { font-size: 22px; letter-spacing: 6px; font-weight: 700; }
h1 { font-size: 34px; font-weight: 300; margin: 0; text-align: right; }
table.lines th { background: ${a}; color: #ffffff; }
table.lines td { border-bottom: 1px solid #eeeeee; }
.total td { background: #f6f6f6; color: ${a}; }`,
  compact: (a) => `
@page { size: A5; margin: 8mm; }
body { font-family: Helvetica, Arial, sans-serif; color: #141414; margin: 0; font-size: 11px; }
.sheet { max-width: 520px; margin: 0 auto; padding: 16px; }
.head { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid ${a}; padding-bottom: 8px; margin-bottom: 12px; }
.brand { font-size: 16px; letter-spacing: 4px; font-weight: 700; }
h1 { font-size: 14px; margin: 0; text-transform: uppercase; }
table.lines td, table.lines th { padding: 4px 2px !important; }
table.lines th { border-bottom: 1px solid ${a}; }
.total td { border-top: 1px solid ${a}; font-size: 13px; }`,
};

const BASE_STYLES = `
* { box-sizing: border-box; }
.meta, .parties { width: 100%; margin-bottom: 20px; font-size: 13px; }
.parties td { vertical-align: top; width: 50%; padding-right: 16px; line-height: 1.5; }
.label { font-size: 11px; letter-spacing: 1px; text-transform: uppercase; color: #77736b; }
table { border-collapse: collapse; }
table.lines { width: 100%; font-size: 13px; margin: 8px 0 16px; }
table.lines th { text-align: left; font-weight: 600; padding: 8px 6px; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; }
table.lines td { padding: 8px 6px; vertical-align: top; }
.num { text-align: right; white-space: nowrap; }
.muted { color: #77736b; font-size: 12px; }
table.totals { margin-left: auto; min-width: 260px; font-size: 13px; }
table.totals td { padding: 4px 6px; }
.total td { font-weight: 700; font-size: 15px; padding-top: 8px; }
.stamp { display: inline-block; margin-top: 8px; padding: 4px 10px; border: 2px solid #b42318; color: #b42318; font-weight: 700; letter-spacing: 2px; }
.signs { display: flex; gap: 48px; margin-top: 56px; font-size: 12px; }
.signs div { flex: 1; border-top: 1px solid #141414; padding-top: 6px; }
.footer { margin-top: 28px; font-size: 12px; color: #55514a; white-space: pre-line; }
@media print { .sheet { padding: 0; } }`;

export function renderInvoice(d: InvoiceData, s: InvoiceSettings, shop: InvoiceShop): string {
  const lang: Locale = s.language === 'customer' ? (d.locale ?? 'sq') : s.language;
  const L = LABELS[lang];
  const show = s.show;
  const accent = HEX.test(s.accentColor) ? s.accentColor : DEFAULT_INVOICE_SETTINGS.accentColor;
  const number = formatInvoiceNumber(s.prefix, d.invoiceNumber, d.issuedAt);
  const line = (...parts: (string | null | undefined | false)[]) =>
    parts
      .filter(Boolean)
      .map((p) => esc(String(p)))
      .join('<br>');

  const seller = line(
    shop.name,
    show.shopAddress && [shop.address, shop.city].filter(Boolean).join(', '),
    show.shopContact && shop.phone && `${L.phone} ${shop.phone}`,
    show.shopContact && shop.email,
    show.vatNumber && shop.vatNumber && `NUI: ${shop.vatNumber}`,
    show.businessNumber && shop.businessNumber && `NRB: ${shop.businessNumber}`,
  );
  const buyer = line(
    d.customer.name,
    `${d.customer.address}, ${d.customer.city}`,
    show.customerPhone && `${L.phone} ${d.customer.phone}`,
    show.customerEmail && d.customer.email,
  );

  const rows = d.items
    .map(
      (i) => `<tr>
<td>${esc(localName(lang, i.productName, i.productNameSq))}${show.variant ? `<br><span class="muted">${esc(`${i.size} · ${colorName(i.color, lang)}`)}</span>` : ''}</td>
${show.sku ? `<td class="muted">${esc(i.sku)}</td>` : ''}
<td class="num">${i.quantity}</td>
<td class="num">${formatEuros(i.unitPriceCents)}</td>
<td class="num">${formatEuros(i.unitPriceCents * i.quantity)}</td>
</tr>`,
    )
    .join('');

  const totals: [string, string][] = [[L.subtotal, formatEuros(d.subtotalCents)]];
  if (d.discountCents > 0) {
    totals.push([
      `${L.discount}${d.promotionCode ? ` (${d.promotionCode})` : ''}`,
      `−${formatEuros(d.discountCents)}`,
    ]);
  }
  totals.push([L.delivery, d.deliveryCents ? formatEuros(d.deliveryCents) : L.free]);
  const vat =
    show.vatBreakdown && s.vatRatePercent > 0
      ? `<tr><td class="muted">${esc(L.vat.replace('{rate}', String(s.vatRatePercent)))}</td><td class="num muted">${formatEuros(includedVat(d.totalCents, s.vatRatePercent))}</td></tr>`
      : '';

  const metaRows = [
    [L.number, number],
    [L.date, date(d.issuedAt)],
    ...(show.orderNumber ? [[L.order, `${d.orderNumber} · ${date(d.orderDate)}`]] : []),
    ...(show.paymentMethod ? [[L.payment, L.methods[d.paymentMethod]]] : []),
  ];

  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${esc(`${L.title} ${number}`)}</title>
<style>${BASE_STYLES}${STYLES[s.template](accent)}</style></head>
<body><div class="sheet">
<div class="head">
  ${show.logo ? `<div class="brand">${esc(shop.name.toUpperCase())}</div>` : '<div></div>'}
  <div><h1>${esc(L.title)}</h1>${d.status === 'CANCELLED' ? `<span class="stamp">${L.cancelled}</span>` : ''}</div>
</div>
<table class="meta">${metaRows.map(([k, v]) => `<tr><td class="label">${esc(k!)}</td><td>${esc(v!)}</td></tr>`).join('')}</table>
<table class="parties"><tr>
  <td><div class="label">${esc(L.seller)}</div>${seller}</td>
  <td><div class="label">${esc(L.buyer)}</div>${buyer}</td>
</tr></table>
<table class="lines"><thead><tr>
  <th>${esc(L.item)}</th>${show.sku ? `<th>${esc(L.sku)}</th>` : ''}<th class="num">${esc(L.qty)}</th><th class="num">${esc(L.price)}</th><th class="num">${esc(L.amount)}</th>
</tr></thead><tbody>${rows}</tbody></table>
<table class="totals">
${totals.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="num">${esc(v)}</td></tr>`).join('')}
<tr class="total"><td>${esc(L.total)}</td><td class="num">${formatEuros(d.totalCents)}</td></tr>
${vat}
</table>
${show.signatures ? `<div class="signs"><div>${esc(L.sellerSign)}</div><div>${esc(L.buyerSign)}</div></div>` : ''}
${s.footerText ? `<div class="footer">${esc(s.footerText)}</div>` : ''}
</div></body></html>`;
}
