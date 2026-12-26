/**
 * Order emails. Plain table layout with inline styles (what email clients
 * render reliably), a text part for every message, and every piece of
 * shopper input HTML-escaped. Customer emails follow the checkout language;
 * the shop alert is English like the admin.
 */
import { colorName } from '../../lib/color-names.js';
import { localName } from '../../lib/localized.js';

export type Locale = 'en' | 'sq';
export type EmailKind =
  'ORDER_CONFIRMATION' | 'SHOP_NEW_ORDER' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_CANCELLED';
type OrderCustomerKind = Exclude<EmailKind, 'SHOP_NEW_ORDER'>;
/** Emails the admin can reword (the shop's own alert stays fixed, in English). */
export const CUSTOMER_EMAIL_KINDS = [
  'ORDER_CONFIRMATION',
  'ORDER_SHIPPED',
  'ORDER_DELIVERED',
  'ORDER_CANCELLED',
  'LOYALTY_REWARD',
  'WELCOME',
  'PASSWORD_RESET',
  'BACK_IN_STOCK',
] as const;
export type CustomerEmailKind = (typeof CUSTOMER_EMAIL_KINDS)[number];

/** Admin-editable words of one email. Plain text with {placeholders}; never HTML. */
export interface EmailTexts {
  subject: string;
  body: string;
}

export const EMAIL_DESIGNS = ['classic', 'minimal', 'bold'] as const;
export type EmailDesign = (typeof EMAIL_DESIGNS)[number];

export interface EmailLook {
  design: EmailDesign;
  /** #rrggbb, used for buttons (and the header in "bold"). */
  accentColor: string;
  /** Extra line above the footer, e.g. "Free alterations in store." */
  footerNote?: string | null;
}

export interface ShopProfile {
  name: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface RenderOptions {
  texts?: EmailTexts;
  look?: EmailLook;
  shop?: ShopProfile;
}

const ORDER_PLACEHOLDERS = ['name', 'order', 'total', 'shop'] as const;
/** What each email may use; the admin editor lists these and the API rejects others. */
export const PLACEHOLDERS: Record<CustomerEmailKind, readonly string[]> = {
  ORDER_CONFIRMATION: ORDER_PLACEHOLDERS,
  ORDER_SHIPPED: ORDER_PLACEHOLDERS,
  ORDER_DELIVERED: ORDER_PLACEHOLDERS,
  ORDER_CANCELLED: ORDER_PLACEHOLDERS,
  LOYALTY_REWARD: ['name', 'offer', 'code', 'until', 'shop'],
  WELCOME: ['name', 'shop'],
  PASSWORD_RESET: ['name', 'shop'],
  BACK_IN_STOCK: ['product', 'size', 'color', 'shop'],
};

export const DEFAULT_LOOK: EmailLook = { design: 'classic', accentColor: '#141414' };

export interface EmailOrder {
  id: string;
  orderNumber: string;
  locale: Locale;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  paymentMethod: 'COD' | 'CARD_POS';
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotionCode: string | null;
  /** Signed-in shoppers get a link to the order in their account. */
  hasAccount?: boolean;
  items: {
    productName: string;
    productNameSq?: string | null;
    size: string;
    color: string;
    quantity: number;
    unitPriceCents: number;
  }[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

/** "1.234,56 €", the same as the shop, without depending on ICU data. */
export function formatEuros(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const euros = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${sign}${euros},${String(abs % 100).padStart(2, '0')} €`;
}

const escapeHtml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );

const DEFAULT_TEXTS: Record<Locale, Record<CustomerEmailKind, EmailTexts>> = {
  en: {
    ORDER_CONFIRMATION: {
      subject: 'Order {order} confirmed',
      body: 'Thank you, {name}. We have your order and will call you to confirm delivery.',
    },
    ORDER_SHIPPED: {
      subject: 'Order {order} is on its way',
      body: 'Good news, {name}: your order has left the shop. The courier will call before delivery.',
    },
    ORDER_DELIVERED: {
      subject: 'Order {order} delivered',
      body: 'Your order has been delivered. We hope you enjoy it, {name}.',
    },
    ORDER_CANCELLED: {
      subject: 'Order {order} cancelled',
      body: 'Your order has been cancelled, {name}. If this is unexpected, reply to this email or call us.',
    },
    LOYALTY_REWARD: {
      subject: 'A thank-you from {shop}: {offer}',
      body: 'Thank you for shopping with {shop}, {name}. Here is {offer} on your next order with code {code}{until}. Use it at checkout with this phone number.',
    },
    WELCOME: {
      subject: 'Welcome to {shop}',
      body: 'Welcome, {name}. Your account is ready: your details fill in at checkout and you can follow every order from your account.',
    },
    PASSWORD_RESET: {
      subject: 'Reset your {shop} password',
      body: 'Hello {name}, we got a request to reset your password. Choose a new one with the button below. If it was not you, ignore this email: your password stays the same.',
    },
    BACK_IN_STOCK: {
      subject: 'Back in stock: {product}',
      body: 'Good news: {product} in size {size} ({color}) is back. Sizes go fast, so order soon if you would like it.',
    },
  },
  sq: {
    ORDER_CONFIRMATION: {
      subject: 'Porosia {order} u konfirmua',
      body: 'Faleminderit, {name}. E morëm porosinë tuaj dhe do t’ju telefonojmë për të konfirmuar dërgesën.',
    },
    ORDER_SHIPPED: {
      subject: 'Porosia {order} është në rrugë',
      body: 'Lajm i mirë, {name}: porosia juaj u nis. Korrieri do t’ju telefonojë para dorëzimit.',
    },
    ORDER_DELIVERED: {
      subject: 'Porosia {order} u dorëzua',
      body: 'Porosia juaj u dorëzua. Shpresojmë t’ju pëlqejë, {name}.',
    },
    ORDER_CANCELLED: {
      subject: 'Porosia {order} u anulua',
      body: 'Porosia juaj u anulua, {name}. Nëse nuk e prisnit, përgjigjuni këtij emaili ose na telefononi.',
    },
    LOYALTY_REWARD: {
      subject: 'Një falënderim nga {shop}: {offer}',
      body: 'Faleminderit që blini te {shop}, {name}. Për porosinë e radhës keni {offer} me kodin {code}{until}. Përdoreni në pagesë me këtë numër telefoni.',
    },
    WELCOME: {
      subject: 'Mirë se vini te {shop}',
      body: 'Mirë se vini, {name}. Llogaria juaj është gati: të dhënat plotësohen vetë në pagesë dhe çdo porosi e ndiqni nga llogaria.',
    },
    PASSWORD_RESET: {
      subject: 'Ndryshoni fjalëkalimin te {shop}',
      body: 'Përshëndetje {name}, morëm një kërkesë për të ndryshuar fjalëkalimin. Zgjidhni një të ri me butonin më poshtë. Nëse nuk ishit ju, injorojeni këtë email: fjalëkalimi mbetet i njëjtë.',
    },
    BACK_IN_STOCK: {
      subject: 'Sërish në stok: {product}',
      body: 'Lajm i mirë: {product} në masën {size} ({color}) është sërish në stok. Masat shiten shpejt, porositeni sa më parë.',
    },
  },
};

export const defaultTexts = (kind: CustomerEmailKind, locale: Locale): EmailTexts =>
  DEFAULT_TEXTS[locale][kind];

const COPY = {
  en: {
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery: 'Delivery',
    free: 'Free',
    total: 'Total',
    payment: { COD: 'Cash on delivery', CARD_POS: 'Card on delivery' },
    deliverTo: 'Delivering to',
    view: 'View your order',
    track: 'Track your order',
    footer: 'Rosseti · Albi Mall, Kati III · Prishtina, Kosovo',
    shopCta: 'Shop now',
    until: ', valid until {date}',
    off: '{v} off',
    resetCta: 'Choose a new password',
    resetNote: 'The link works for 1 hour and only once.',
    accountCta: 'Start shopping',
    productCta: 'View product',
    unsubscribeNote:
      'You asked to be told when this size was back. This is the only email we send about it.',
  },
  sq: {
    subtotal: 'Nëntotali',
    discount: 'Zbritja',
    delivery: 'Dërgesa',
    free: 'Falas',
    total: 'Totali',
    payment: { COD: 'Para në dorëzim', CARD_POS: 'Kartelë në dorëzim' },
    deliverTo: 'Dërgohet te',
    view: 'Shikoni porosinë',
    track: 'Gjurmo porosinë',
    footer: 'Rosseti · Albi Mall, Kati III · Prishtinë, Kosovë',
    shopCta: 'Blini tani',
    until: ', i vlefshëm deri më {date}',
    off: '{v} zbritje',
    resetCta: 'Zgjidhni fjalëkalim të ri',
    resetNote: 'Lidhja vlen 1 orë dhe përdoret vetëm një herë.',
    accountCta: 'Filloni blerjet',
    productCta: 'Shikoni produktin',
    unsubscribeNote:
      'Kërkuat të njoftoheni kur kjo masë të kthehej. Ky është i vetmi email që dërgojmë për të.',
  },
} as const;

const fill = (t: string, v: Record<string, string>) =>
  t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

function lines(o: EmailOrder, lang: Locale) {
  const c = COPY[lang];
  const rows = o.items.map((i) => ({
    label: localName(lang, i.productName, i.productNameSq),
    detail: `${i.size} · ${colorName(i.color, lang)} × ${i.quantity}`,
    amount: formatEuros(i.unitPriceCents * i.quantity),
  }));
  const totals: [string, string][] = [[c.subtotal, formatEuros(o.subtotalCents)]];
  if (o.discountCents > 0) {
    totals.push([
      `${c.discount}${o.promotionCode ? ` (${o.promotionCode})` : ''}`,
      formatEuros(-o.discountCents),
    ]);
  }
  totals.push([c.delivery, o.deliveryCents ? formatEuros(o.deliveryCents) : c.free]);
  return { rows, totals, total: [c.total, formatEuros(o.totalCents)] as const };
}

const HEX = /^#[0-9a-fA-F]{6}$/;

function footerLine(lang: Locale, shop?: ShopProfile) {
  if (!shop) return COPY[lang].footer;
  const place = [shop.address, shop.city].filter(Boolean).join(', ');
  return [shop.name, place, shop.phone, shop.email].filter(Boolean).join(' · ');
}

/** One heading, one text, one button: used by the custom-made emails. */
export function renderSimpleEmail(
  lang: Locale,
  m: { subject: string; body: string; cta: string; link: string },
  opts: RenderOptions = {},
): RenderedEmail {
  const html = layout(
    lang,
    m.subject,
    `${heading(m.subject)}
${paragraph(m.body)}${button(m.link, m.cta, accentOf(opts))}`,
    opts,
  );
  const text = [
    m.subject,
    '',
    m.body,
    '',
    `${m.cta}: ${m.link}`,
    '',
    ...(opts.look?.footerNote ? [opts.look.footerNote] : []),
    footerLine(lang, opts.shop),
  ].join('\n');
  return { subject: m.subject, html, text };
}

/** Paragraphs of admin text: escaped, line breaks kept. */
const paragraph = (text: string) =>
  `<p style="margin:0;font-size:15px;line-height:1.5">${escapeHtml(text).replace(/\r?\n/g, '<br>')}</p>`;

function layout(lang: Locale, title: string, body: string, opts: RenderOptions = {}) {
  const look = opts.look ?? DEFAULT_LOOK;
  const accent = HEX.test(look.accentColor) ? look.accentColor : DEFAULT_LOOK.accentColor;
  const brand = escapeHtml(opts.shop?.name?.toUpperCase() || 'ROSSETI');
  const note = look.footerNote
    ? `<p style="margin:0 0 8px;font-size:13px;color:#55514a">${escapeHtml(look.footerNote)}</p>`
    : '';
  const footer = `${note}${escapeHtml(footerLine(lang, opts.shop))}`;
  const head = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>`;
  if (look.design === 'minimal') {
    return `${head}
<body style="margin:0;background:#ffffff;font-family:Helvetica,Arial,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:8px 0 16px;border-bottom:2px solid ${accent};font-size:15px;letter-spacing:4px;font-weight:600">${brand}</td></tr>
<tr><td style="padding:24px 0">${body}</td></tr>
<tr><td style="padding:16px 0;font-size:12px;color:#77736b">${footer}</td></tr>
</table></td></tr></table></body></html>`;
  }
  const header =
    look.design === 'bold'
      ? `<tr><td align="center" style="padding:28px 32px;background:${accent};color:#ffffff;font-size:22px;letter-spacing:6px;font-weight:600">${brand}</td></tr>`
      : `<tr><td style="padding:28px 32px;border-bottom:1px solid #e6e2da;font-size:22px;letter-spacing:6px;font-weight:600">${brand}</td></tr>`;
  return `${head}
<body style="margin:0;background:#f4f2ee;font-family:Helvetica,Arial,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff${look.design === 'classic' ? `;border-top:3px solid ${accent}` : ''}">
${header}
<tr><td style="padding:28px 32px">${body}</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e6e2da;font-size:12px;color:#77736b">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

function orderTable(o: EmailOrder, lang: Locale) {
  const c = COPY[lang];
  const { rows, totals, total } = lines(o, lang);
  const td = 'padding:10px 0;border-bottom:1px solid #eeeae3;font-size:14px';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0">
${rows
  .map(
    (r) =>
      `<tr><td style="${td}"><strong>${escapeHtml(r.label)}</strong><br><span style="color:#77736b">${escapeHtml(r.detail)}</span></td><td align="right" style="${td};white-space:nowrap">${r.amount}</td></tr>`,
  )
  .join('\n')}
${totals
  .map(
    ([k, v]) =>
      `<tr><td style="padding:6px 0;font-size:14px;color:#55514a">${escapeHtml(k)}</td><td align="right" style="padding:6px 0;font-size:14px">${escapeHtml(v)}</td></tr>`,
  )
  .join('\n')}
<tr><td style="padding:12px 0;font-size:16px;font-weight:600;border-top:1px solid #141414">${total[0]}</td><td align="right" style="padding:12px 0;font-size:16px;font-weight:600;border-top:1px solid #141414">${total[1]}</td></tr>
</table>
<p style="margin:0 0 4px;font-size:14px;color:#55514a">${escapeHtml(c.payment[o.paymentMethod])}</p>
<p style="margin:0;font-size:14px;color:#55514a">${escapeHtml(c.deliverTo)}: ${escapeHtml(`${o.shippingAddress}, ${o.shippingCity}`)}</p>`;
}

function orderText(o: EmailOrder, lang: Locale) {
  const c = COPY[lang];
  const { rows, totals, total } = lines(o, lang);
  return [
    ...rows.map((r) => `${r.label} (${r.detail})  ${r.amount}`),
    '',
    ...totals.map(([k, v]) => `${k}: ${v}`),
    `${total[0]}: ${total[1]}`,
    '',
    c.payment[o.paymentMethod],
    `${c.deliverTo}: ${o.shippingAddress}, ${o.shippingCity}`,
  ].join('\n');
}

const accentOf = (opts: RenderOptions) => {
  const a = opts.look?.accentColor;
  return a && HEX.test(a) ? a : DEFAULT_LOOK.accentColor;
};

const button = (href: string, label: string, accent: string) =>
  `<p style="margin:24px 0 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;background:${accent};color:#ffffff;text-decoration:none;font-size:13px;letter-spacing:1px;text-transform:uppercase">${escapeHtml(label)}</a></p>`;

const heading = (text: string) =>
  `<h1 style="margin:0 0 12px;font-size:20px;font-weight:500">${escapeHtml(text)}</h1>`;

export function renderOrderEmail(
  kind: EmailKind,
  o: EmailOrder,
  shopUrl: string,
  opts: RenderOptions = {},
): RenderedEmail {
  const base = shopUrl.replace(/\/$/, '');
  const accent = accentOf(opts);
  if (kind === 'SHOP_NEW_ORDER') {
    const subject = `New order ${o.orderNumber} · ${formatEuros(o.totalCents)}`;
    const link = `${base}/admin/orders/${o.id}`;
    const who = `${o.customerName} · ${o.customerPhone}`;
    const html = layout(
      'en',
      subject,
      `${heading(subject)}
<p style="margin:0;font-size:14px">${escapeHtml(who)}</p>${orderTable(o, 'en')}${button(link, 'Open in admin', accent)}`,
      opts,
    );
    return { subject, html, text: `${subject}\n${who}\n\n${orderText(o, 'en')}\n\n${link}` };
  }

  const c = COPY[o.locale];
  const texts = opts.texts ?? defaultTexts(kind as OrderCustomerKind, o.locale);
  const vars = {
    name: o.customerName,
    order: o.orderNumber,
    total: formatEuros(o.totalCents),
    shop: opts.shop?.name || 'Rosseti',
  };
  const subject = fill(texts.subject, vars);
  const lead = fill(texts.body, vars);
  // Account holders open the order in their account; guests get the tracking page.
  const prefix = `${base}${o.locale === 'sq' ? '/sq' : ''}`;
  const link = o.hasAccount
    ? `${prefix}/account/orders/${o.id}`
    : `${prefix}/track-order?order=${encodeURIComponent(o.orderNumber)}`;
  const cta = o.hasAccount ? c.view : c.track;
  const html = layout(
    o.locale,
    subject,
    `${heading(subject)}
${paragraph(lead)}${orderTable(o, o.locale)}${button(link, cta, accent)}`,
    opts,
  );
  const text = [
    subject,
    '',
    lead,
    '',
    orderText(o, o.locale),
    '',
    `${cta}: ${link}`,
    '',
    ...(opts.look?.footerNote ? [opts.look.footerNote] : []),
    footerLine(o.locale, opts.shop),
  ].join('\n');
  return { subject, html, text };
}

export interface RewardDetails {
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  endsAt: Date | null;
  customerName: string;
  locale: Locale;
}

const rewardOffer = (r: RewardDetails) =>
  fill(COPY[r.locale].off, {
    v: r.type === 'PERCENT' ? `${r.value}%` : formatEuros(r.value),
  });

/** "20.01.2027" in Kosovo time, without ICU data. */
const shortDate = (d: Date) => {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(d);
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${get('day')}.${get('month')}.${get('year')}`;
};

const rewardVars = (r: RewardDetails, shop?: ShopProfile) => ({
  name: r.customerName,
  offer: rewardOffer(r),
  code: r.code,
  until: r.endsAt ? fill(COPY[r.locale].until, { date: shortDate(r.endsAt) }) : '',
  shop: shop?.name || 'Rosseti',
});

/** Short text for SMS / Viber / WhatsApp, and the body of the reward email. */
export function rewardMessage(r: RewardDetails, texts?: EmailTexts, shop?: ShopProfile): string {
  return fill((texts ?? defaultTexts('LOYALTY_REWARD', r.locale)).body, rewardVars(r, shop));
}

export function renderRewardEmail(
  r: RewardDetails,
  shopUrl: string,
  opts: RenderOptions = {},
): RenderedEmail {
  const c = COPY[r.locale];
  const texts = opts.texts ?? defaultTexts('LOYALTY_REWARD', r.locale);
  const subject = fill(texts.subject, rewardVars(r, opts.shop));
  const body = rewardMessage(r, texts, opts.shop);
  const link = `${shopUrl.replace(/\/$/, '')}${r.locale === 'sq' ? '/sq' : ''}/shop`;
  const html = layout(
    r.locale,
    subject,
    `${heading(subject)}
${paragraph(body)}
<p style="margin:20px 0 0;padding:14px;border:1px dashed #141414;text-align:center;font-size:20px;letter-spacing:3px;font-weight:600">${escapeHtml(r.code)}</p>${button(link, c.shopCta, accentOf(opts))}`,
    opts,
  );
  const text = [
    subject,
    '',
    body,
    '',
    `${c.shopCta}: ${link}`,
    '',
    ...(opts.look?.footerNote ? [opts.look.footerNote] : []),
    footerLine(r.locale, opts.shop),
  ].join('\n');
  return { subject, html, text };
}

export interface StockDigestItem {
  productName: string;
  size: string;
  color: string;
  sku: string;
  stockQty: number;
}

/** Morning email to the shop: sold-out and low sizes. English, like the order alert. */
export function renderStockDigest(
  d: { low: number; out: number; items: StockDigestItem[] },
  shopUrl: string,
  opts: RenderOptions = {},
): RenderedEmail {
  const parts = [
    ...(d.out ? [`${d.out} sold out`] : []),
    ...(d.low ? [`${d.low} running low`] : []),
  ];
  const subject = `Stock check: ${parts.join(', ')}`;
  const link = `${shopUrl.replace(/\/$/, '')}/admin/inventory`;
  const label = (i: StockDigestItem) => (i.stockQty <= 0 ? 'Sold out' : `${i.stockQty} left`);
  const td = 'padding:10px 0;border-bottom:1px solid #eeeae3;font-size:14px';
  const rows = d.items
    .map(
      (
        i,
      ) => `<tr><td style="${td}">${escapeHtml(i.productName)}<br><span style="color:#77736b;font-size:12px">Size ${escapeHtml(i.size)} · ${escapeHtml(i.color)} · ${escapeHtml(i.sku)}</span></td>
<td align="right" style="${td};white-space:nowrap;font-weight:600${i.stockQty <= 0 ? ';color:#a0281c' : ''}">${label(i)}</td></tr>`,
    )
    .join('\n');
  const more = d.low + d.out - d.items.length;
  const html = layout(
    'en',
    subject,
    `${heading(subject)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0">${rows}</table>
${more > 0 ? `<p style="margin:0;font-size:13px;color:#77736b">and ${more} more.</p>` : ''}${button(link, 'Open inventory', accentOf(opts))}`,
    opts,
  );
  const text = [
    subject,
    '',
    ...d.items.map((i) => `${i.productName} · Size ${i.size} · ${i.color}: ${label(i)}`),
    ...(more > 0 ? [`and ${more} more.`] : []),
    '',
    link,
  ].join('\n');
  return { subject, html, text };
}

export interface AccountDetails {
  customerName: string;
  locale: Locale;
}

/** Welcome and password reset emails. `resetToken` only for PASSWORD_RESET. */
export function renderAccountEmail(
  kind: 'WELCOME' | 'PASSWORD_RESET',
  a: AccountDetails,
  shopUrl: string,
  opts: RenderOptions & { resetToken?: string } = {},
): RenderedEmail {
  const c = COPY[a.locale];
  const base = `${shopUrl.replace(/\/$/, '')}${a.locale === 'sq' ? '/sq' : ''}`;
  const texts = opts.texts ?? defaultTexts(kind, a.locale);
  const vars = { name: a.customerName, shop: opts.shop?.name || 'Rosseti' };
  const subject = fill(texts.subject, vars);
  const body = fill(texts.body, vars);
  const reset = kind === 'PASSWORD_RESET';
  const link = reset
    ? `${base}/reset-password?token=${encodeURIComponent(opts.resetToken ?? '')}`
    : `${base}/shop`;
  const cta = reset ? c.resetCta : c.accountCta;
  const note = reset
    ? `<p style="margin:16px 0 0;font-size:13px;color:#77736b">${escapeHtml(c.resetNote)}</p>`
    : '';
  const html = layout(
    a.locale,
    subject,
    `${heading(subject)}
${paragraph(body)}${button(link, cta, accentOf(opts))}${note}`,
    opts,
  );
  const text = [
    subject,
    '',
    body,
    '',
    `${cta}: ${link}`,
    ...(reset ? ['', c.resetNote] : []),
    '',
    ...(opts.look?.footerNote ? [opts.look.footerNote] : []),
    footerLine(a.locale, opts.shop),
  ].join('\n');
  return { subject, html, text };
}

export interface BackInStockDetails {
  productName: string;
  slug: string;
  size: string;
  color: string;
  locale: Locale;
}

/** "Back in stock" for a size the shopper asked about. Sent once per sign-up. */
export function renderBackInStockEmail(
  d: BackInStockDetails,
  shopUrl: string,
  opts: RenderOptions = {},
): RenderedEmail {
  const c = COPY[d.locale];
  const texts = opts.texts ?? defaultTexts('BACK_IN_STOCK', d.locale);
  const vars = {
    product: d.productName,
    size: d.size,
    color: colorName(d.color, d.locale),
    shop: opts.shop?.name || 'Rosseti',
  };
  const subject = fill(texts.subject, vars);
  const body = fill(texts.body, vars);
  const link = `${shopUrl.replace(/\/$/, '')}${d.locale === 'sq' ? '/sq' : ''}/products/${encodeURIComponent(d.slug)}`;
  const html = layout(
    d.locale,
    subject,
    `${heading(subject)}
${paragraph(body)}${button(link, c.productCta, accentOf(opts))}
<p style="margin:16px 0 0;font-size:12px;color:#77736b">${escapeHtml(c.unsubscribeNote)}</p>`,
    opts,
  );
  const text = [
    subject,
    '',
    body,
    '',
    `${c.productCta}: ${link}`,
    '',
    c.unsubscribeNote,
    '',
    ...(opts.look?.footerNote ? [opts.look.footerNote] : []),
    footerLine(d.locale, opts.shop),
  ].join('\n');
  return { subject, html, text };
}
