/**
 * Order emails. Plain table layout with inline styles (what email clients
 * render reliably), a text part for every message, and every piece of
 * shopper input HTML-escaped. Customer emails follow the checkout language;
 * the shop alert is English like the admin.
 */
export type Locale = 'en' | 'sq';
export type EmailKind =
  'ORDER_CONFIRMATION' | 'SHOP_NEW_ORDER' | 'ORDER_SHIPPED' | 'ORDER_DELIVERED' | 'ORDER_CANCELLED';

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

const COPY = {
  en: {
    subject: {
      ORDER_CONFIRMATION: 'Order {n} confirmed',
      ORDER_SHIPPED: 'Order {n} is on its way',
      ORDER_DELIVERED: 'Order {n} delivered',
      ORDER_CANCELLED: 'Order {n} cancelled',
    },
    lead: {
      ORDER_CONFIRMATION:
        'Thank you, {name}. We have your order and will call you to confirm delivery.',
      ORDER_SHIPPED:
        'Good news, {name}: your order has left the shop. The courier will call before delivery.',
      ORDER_DELIVERED: 'Your order has been delivered. We hope you enjoy it, {name}.',
      ORDER_CANCELLED:
        'Your order has been cancelled, {name}. If this is unexpected, reply to this email or call us.',
    },
    subtotal: 'Subtotal',
    discount: 'Discount',
    delivery: 'Delivery',
    free: 'Free',
    total: 'Total',
    payment: { COD: 'Cash on delivery', CARD_POS: 'Card on delivery' },
    deliverTo: 'Delivering to',
    view: 'View your order',
    footer: 'Rosseti · Albi Mall, Kati III · Prishtina, Kosovo',
  },
  sq: {
    subject: {
      ORDER_CONFIRMATION: 'Porosia {n} u konfirmua',
      ORDER_SHIPPED: 'Porosia {n} është në rrugë',
      ORDER_DELIVERED: 'Porosia {n} u dorëzua',
      ORDER_CANCELLED: 'Porosia {n} u anulua',
    },
    lead: {
      ORDER_CONFIRMATION:
        'Faleminderit, {name}. E morëm porosinë tuaj dhe do t’ju telefonojmë për të konfirmuar dërgesën.',
      ORDER_SHIPPED:
        'Lajm i mirë, {name}: porosia juaj u nis. Korrieri do t’ju telefonojë para dorëzimit.',
      ORDER_DELIVERED: 'Porosia juaj u dorëzua. Shpresojmë t’ju pëlqejë, {name}.',
      ORDER_CANCELLED:
        'Porosia juaj u anulua, {name}. Nëse nuk e prisnit, përgjigjuni këtij emaili ose na telefononi.',
    },
    subtotal: 'Nëntotali',
    discount: 'Zbritja',
    delivery: 'Dërgesa',
    free: 'Falas',
    total: 'Totali',
    payment: { COD: 'Para në dorëzim', CARD_POS: 'Kartelë në dorëzim' },
    deliverTo: 'Dërgohet te',
    view: 'Shikoni porosinë',
    footer: 'Rosseti · Albi Mall, Kati III · Prishtinë, Kosovë',
  },
} as const;

const fill = (t: string, v: Record<string, string>) =>
  t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

function lines(o: EmailOrder, c: (typeof COPY)[Locale]) {
  const rows = o.items.map((i) => ({
    label: i.productName,
    detail: `${i.size} · ${i.color} × ${i.quantity}`,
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

function layout(lang: Locale, title: string, body: string, footer: string) {
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#f4f2ee;font-family:Helvetica,Arial,sans-serif;color:#141414">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2ee"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="padding:28px 32px;border-bottom:1px solid #e6e2da;font-size:22px;letter-spacing:6px;font-weight:600">ROSSETI</td></tr>
<tr><td style="padding:28px 32px">${body}</td></tr>
<tr><td style="padding:20px 32px;border-top:1px solid #e6e2da;font-size:12px;color:#77736b">${escapeHtml(footer)}</td></tr>
</table></td></tr></table></body></html>`;
}

function orderTable(o: EmailOrder, c: (typeof COPY)[Locale]) {
  const { rows, totals, total } = lines(o, c);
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

function orderText(o: EmailOrder, c: (typeof COPY)[Locale]) {
  const { rows, totals, total } = lines(o, c);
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

const button = (href: string, label: string) =>
  `<p style="margin:24px 0 0"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 20px;background:#141414;color:#ffffff;text-decoration:none;font-size:13px;letter-spacing:1px;text-transform:uppercase">${escapeHtml(label)}</a></p>`;

export function renderOrderEmail(kind: EmailKind, o: EmailOrder, shopUrl: string): RenderedEmail {
  const base = shopUrl.replace(/\/$/, '');
  if (kind === 'SHOP_NEW_ORDER') {
    const c = COPY.en;
    const subject = `New order ${o.orderNumber} · ${formatEuros(o.totalCents)}`;
    const link = `${base}/admin/orders/${o.id}`;
    const who = `${o.customerName} · ${o.customerPhone}`;
    const html = layout(
      'en',
      subject,
      `<h1 style="margin:0 0 8px;font-size:20px;font-weight:500">${escapeHtml(subject)}</h1>
<p style="margin:0;font-size:14px">${escapeHtml(who)}</p>${orderTable(o, c)}${button(link, 'Open in admin')}`,
      c.footer,
    );
    return { subject, html, text: `${subject}\n${who}\n\n${orderText(o, c)}\n\n${link}` };
  }

  const c = COPY[o.locale];
  const subject = fill(c.subject[kind], { n: o.orderNumber });
  const lead = fill(c.lead[kind], { name: o.customerName });
  const link = o.hasAccount
    ? `${base}${o.locale === 'sq' ? '/sq' : ''}/account/orders/${o.id}`
    : undefined;
  const html = layout(
    o.locale,
    subject,
    `<h1 style="margin:0 0 12px;font-size:20px;font-weight:500">${escapeHtml(subject)}</h1>
<p style="margin:0;font-size:15px;line-height:1.5">${escapeHtml(lead)}</p>${orderTable(o, c)}${link ? button(link, c.view) : ''}`,
    c.footer,
  );
  const text = [
    subject,
    '',
    lead,
    '',
    orderText(o, c),
    ...(link ? ['', `${c.view}: ${link}`] : []),
    '',
    c.footer,
  ].join('\n');
  return { subject, html, text };
}
