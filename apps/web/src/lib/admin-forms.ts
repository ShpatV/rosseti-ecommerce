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

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150);
}
