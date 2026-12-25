import { z } from 'zod';
import type { DateRange } from '../reports/reports.schemas.js';

const slug = z
  .string()
  .min(1)
  .max(150)
  .regex(/^[a-z0-9-]+$/);

/** One product page view, with the products opened just before it in this visit. */
export const productViewSchema = z.strictObject({ slug, previous: z.array(slug).max(5) });
export type ProductView = z.infer<typeof productViewSchema>;

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Heatmap columns: days up to a month, then weeks, then 30-day blocks. */
export function periodsOf(range: DateRange): { days: number; periods: DateRange[] } {
  const start = Date.parse(range.from);
  const end = Date.parse(range.to);
  const total = (end - start) / DAY + 1;
  const days = total <= 31 ? 1 : total <= 120 ? 7 : 30;
  const periods = Array.from({ length: Math.ceil(total / days) }, (_, i) => {
    const from = start + i * days * DAY;
    return { from: iso(from), to: iso(Math.min(from + (days - 1) * DAY, end)) };
  });
  return { days, periods };
}
