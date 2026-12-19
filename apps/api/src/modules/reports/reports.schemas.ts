import { z } from 'zod';

/** Kosovo uses Central European Time; IANA lists it under Belgrade. */
export const SHOP_TIME_ZONE = 'Europe/Belgrade';
export const MAX_RANGE_DAYS = 366;

const localDate = z.iso.date();

const dayNumber = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;

export const rangeSchema = z
  .strictObject({ from: localDate, to: localDate })
  .refine((r) => r.from <= r.to, { path: ['to'], message: '"to" must not be before "from"' })
  .refine((r) => dayNumber(r.to) - dayNumber(r.from) + 1 <= MAX_RANGE_DAYS, {
    path: ['to'],
    message: `At most ${MAX_RANGE_DAYS} days`,
  });

export type DateRange = z.infer<typeof rangeSchema>;

/** The period of the same length just before `range`. */
export function previousRange(range: DateRange): DateRange {
  const from = dayNumber(range.from);
  const days = dayNumber(range.to) - from + 1;
  const iso = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  return { from: iso(from - days), to: iso(from - 1) };
}

/** One CSV cell: quoted when needed, and safe to open in Excel (no formula injection). */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) || s.startsWith("'") ? `"${s.replace(/"/g, '""')}"` : s;
}

export const euros = (cents: number) => (cents / 100).toFixed(2);
