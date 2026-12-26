/** Accepts "24,90", "24.90", "24", "1.234,50". Returns cents or null if invalid. */
export function parsePriceInput(input: string): number | null {
  const s = input.trim();
  if (!s) return null;
  let normalised: string;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) normalised = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d+([.,]\d{1,2})?$/.test(s)) normalised = s.replace(',', '.');
  else return null;
  const cents = Math.round(Number(normalised) * 100);
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

export const centsToInput = (cents: number) =>
  `${Math.floor(cents / 100)},${String(cents % 100).padStart(2, '0')}`;

/** The price after `percent` off, in the shopper's favour when it does not divide evenly. */
export const percentOff = (cents: number, percent: number) =>
  Math.floor((cents * (100 - percent)) / 100);

/** An ISO time as the value of a datetime-local input, in this computer's time zone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150);
}

/** What a discount code or loyalty reward takes off. */
export const DISCOUNT_TYPES = [
  { value: 'PERCENT', label: 'Percentage off' },
  { value: 'FIXED', label: 'Fixed amount off' },
] as const;
