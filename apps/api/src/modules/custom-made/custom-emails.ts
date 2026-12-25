import type { Garment } from './custom-made.options.js';

export const CUSTOM_EMAILS = [
  'RECEIVED',
  'PRICED',
  'READY',
  'CANCELLED',
  'SHOP_NEW',
  'SHOP_ACCEPTED',
  'SHOP_CHANGE',
] as const;
export type CustomEmailKind = (typeof CUSTOM_EMAILS)[number];
export const isShopEmail = (k: CustomEmailKind) => k.startsWith('SHOP_');

const GARMENT: Record<'en' | 'sq', Record<Garment, string>> = {
  en: {
    SUIT: 'suit',
    JACKET: 'jacket',
    TROUSERS: 'trousers',
    WAISTCOAT: 'waistcoat',
    SHIRT: 'shirt',
    COAT: 'coat',
    OTHER: 'custom piece',
  },
  sq: {
    SUIT: 'kostum',
    JACKET: 'xhaketë',
    TROUSERS: 'pantallona',
    WAISTCOAT: 'jelek',
    SHIRT: 'këmishë',
    COAT: 'pallto',
    OTHER: 'porosi e veçantë',
  },
};

export interface CustomEmailData {
  id: string;
  requestNumber: string;
  accessKey: string;
  locale: 'en' | 'sq';
  customerName: string;
  customerPhone: string;
  garment: string;
  quantity: number;
  /** The day the customer would like to come by, in words. */
  visit: string | null;
  /** Already formatted, e.g. "349,00 €". */
  price: string | null;
  deposit: string | null;
  shopMessage: string | null;
  changeRequest: string | null;
}

const VISIT_TIME = {
  en: { morning: 'morning', afternoon: 'afternoon' },
  sq: { morning: 'paradite', afternoon: 'pasdite' },
};
/** "Tuesday 29 December, morning" (a calendar day, no time zone). */
export function formatVisit(on: Date | null, time: string | null, locale: 'en' | 'sq') {
  if (!on || (time !== 'morning' && time !== 'afternoon')) return null;
  const day = new Intl.DateTimeFormat(locale === 'sq' ? 'sq-AL' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(on);
  return `${day}, ${VISIT_TIME[locale][time]}`;
}

/** Subject, body and button of each custom-made email. Shop emails are always English. */
export function customEmailText(kind: CustomEmailKind, d: CustomEmailData, shopUrl: string) {
  const base = shopUrl.replace(/\/$/, '');
  const n = d.requestNumber;
  const piece = (l: 'en' | 'sq') =>
    `${GARMENT[l][d.garment as Garment] ?? d.garment}${d.quantity > 1 ? ` × ${d.quantity}` : ''}`;
  if (isShopEmail(kind)) {
    const who = `${d.customerName}, ${d.customerPhone}`;
    const [subject, body] = {
      SHOP_NEW: [
        `New custom request ${n}`,
        `${piece('en')}\n${who}\n${d.visit ? `Wants to visit: ${d.visit}. Call to agree on the time.\n` : ''}\nCheck it and set the price.`,
      ],
      SHOP_ACCEPTED: [`${n}: price accepted`, `${who} accepted ${d.price}. Deposit: ${d.deposit}.`],
      SHOP_CHANGE: [`${n}: customer asked for a change`, `${who}\n\n${d.changeRequest ?? ''}`],
    }[kind as 'SHOP_NEW' | 'SHOP_ACCEPTED' | 'SHOP_CHANGE'] as [string, string];
    return { subject, body, cta: 'Open request', link: `${base}/admin/custom/${d.id}` };
  }
  const sq = d.locale === 'sq';
  const message = d.shopMessage ? `\n\n${d.shopMessage}` : '';
  const texts: Record<string, [string, string]> = sq
    ? {
        RECEIVED: [
          `Kërkesa ${n} u pranua`,
          `Faleminderit, ${d.customerName}. Rrobaqepësi ynë do ta shikojë kërkesën (${piece('sq')}) dhe do t'ju dërgojë çmimin.${d.visit ? ` Ju telefonojmë për ta caktuar orën e vizitës (${d.visit}).` : ''}`,
        ],
        PRICED: [
          `Çmimi për kërkesën ${n}: ${d.price}`,
          `${d.customerName}, çmimi për porosinë tuaj (${piece('sq')}) është ${d.price}. Paradhënia: ${d.deposit}. Hapeni kërkesën për ta pranuar ose për të kërkuar një ndryshim.${message}`,
        ],
        READY: [
          `Porosia ${n} është gati`,
          `${d.customerName}, porosia juaj (${piece('sq')}) është gati. Do t'ju telefonojmë për provën ose dorëzimin.`,
        ],
        CANCELLED: [
          `Kërkesa ${n} u anulua`,
          `${d.customerName}, kërkesa juaj u anulua. Nëse nuk e prisnit këtë, na telefononi.`,
        ],
      }
    : {
        RECEIVED: [
          `Request ${n} received`,
          `Thank you, ${d.customerName}. Our tailor will look at your request (${piece('en')}) and send you the price.${d.visit ? ` We will call you to agree on the time of your visit (${d.visit}).` : ''}`,
        ],
        PRICED: [
          `Your price for ${n}: ${d.price}`,
          `${d.customerName}, the price for your order (${piece('en')}) is ${d.price}. Deposit: ${d.deposit}. Open the request to accept it or ask for a change.${message}`,
        ],
        READY: [
          `${n} is ready`,
          `${d.customerName}, your order (${piece('en')}) is ready. We will call you about the fitting or delivery.`,
        ],
        CANCELLED: [
          `Request ${n} cancelled`,
          `${d.customerName}, your request was cancelled. If this is unexpected, please call us.`,
        ],
      };
  const [subject, body] = texts[kind]!;
  return {
    subject,
    body,
    cta: sq ? 'Shikoni kërkesën' : 'View your request',
    link: `${base}${sq ? '/sq' : ''}/custom/request/${d.accessKey}`,
  };
}
