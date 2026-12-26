/** Words that say nothing about the topic, already folded. Albanian (with dialect) and English. */
const FILLER = new Set(
  (
    'a ai ajo e i o u te ta me ne na nje per nga dhe ose se qe qi as po jo ka kam keni kemi kane eshte jane ' +
    'jam jeni isha do dua doja duhet mund mundem munem mundeni mundet ju juve jua ti une mua mu m ma tek te nese edhe ' +
    'cfare cka qka cila cili cilat sa si ndonje ndonji kete kjo ky keto ime im imja tuaj jone tash shume lutem ' +
    'is it the an of to in on at and or if do does did can could will would should have has had i you we they my your our ' +
    'me this that these are am be been was what which how there any some please get for with from want need like dont'
  ).split(' '),
);

/** Lower case without diacritics: shoppers rarely type ë and ç. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Every word, folded. "m’a" becomes "ma". */
export const words = (s: string): string[] =>
  fold(s)
    .replace(/['’`]/g, '')
    .match(/[a-z0-9]+/g) ?? [];

/** The same question, however it is typed: what missed questions are grouped by. */
export const questionKey = (s: string) => words(s).join(' ').slice(0, 300);

/** The words that carry the question. */
export const tokens = (s: string) => words(s).filter((w) => !FILLER.has(w));

const ENDINGS = [
  'eve',
  'ave',
  'ing',
  'et',
  'at',
  'it',
  'in',
  'en',
  'es',
  'ed',
  'a',
  'e',
  'i',
  'u',
  's',
];

/** Cuts one common Albanian or English ending, always keeping three letters. */
export function stem(w: string): string {
  const end = ENDINGS.find((s) => w.endsWith(s) && w.length - s.length >= 3);
  return end ? w.slice(0, -end.length) : w;
}

/** At most one letter added, missing or different. */
function oneTypo(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i += 1;
  let j = 0;
  while (j < Math.min(a.length, b.length) - i && a.at(-1 - j) === b.at(-1 - j)) j += 1;
  return Math.max(a.length, b.length) - i - j <= 1;
}

/** Same word in another form (kostum, kostumi) or with a typo. Folded words only. */
export function similar(a: string, b: string): boolean {
  if (a === b) return true;
  if (a.length < 3 || b.length < 3 || /\d/.test(a + b)) return false;
  if (stem(a) === stem(b)) return true;
  const longest = Math.max(a.length, b.length);
  let prefix = 0;
  while (prefix < Math.min(a.length, b.length) && a[prefix] === b[prefix]) prefix += 1;
  if (prefix >= 5 && prefix >= longest * 0.6) return true;
  return Math.min(a.length, b.length) >= 6 && oneTypo(a, b);
}

/** Contact details never belong in the list of missed questions. */
export const redact = (s: string) =>
  s
    .replace(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/g, '[email]')
    .replace(/\+?\d(?:[\s\-/().]*\d){4,}/g, '[number]');

export const LIVE_VALUES = [
  'deliveryFee',
  'freeDeliveryFrom',
  'paymentMethods',
  'phone',
  'address',
  'hours',
] as const;
export type LiveValue = (typeof LIVE_VALUES)[number];

const PLACEHOLDER = /\{(\w+)\}/g;
export const placeholdersIn = (s: string) => [...s.matchAll(PLACEHOLDER)].map((m) => m[1]!);

/** Puts today's values in; a line that needs a value the shop has not set is left out. */
export function fillLiveValues(
  text: string,
  values: Partial<Record<LiveValue, string | null>>,
): string | null {
  const value = (k: string) => values[k as LiveValue];
  const lines = text
    .split('\n')
    .filter((line) => placeholdersIn(line).every((k) => value(k)))
    .map((line) => line.replace(PLACEHOLDER, (_, k: string) => value(k)!));
  return lines.join('\n').trim() || null;
}
