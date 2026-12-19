/** Kosovo time, as the API uses for its daily buckets. */
export const SHOP_TIME_ZONE = 'Europe/Belgrade';

/** Clean y-axis ticks (steps of 1, 2 or 5 × 10ⁿ) from 0 to at least `max`. */
export function niceTicks(max: number, target = 5): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: top / step + 1 }, (_, i) => i * step);
}

const one = (n: number) => n.toFixed(1).replace(/\.0$/, '').replace('.', ',');

/** 950 €, 12,5K €, 4,2M € (cents in). */
export function compactEuros(cents: number): string {
  const e = cents / 100;
  if (Math.abs(e) >= 1_000_000) return `${one(e / 1_000_000)}M €`;
  if (Math.abs(e) >= 10_000) return `${one(e / 1_000)}K €`;
  return `${Math.round(e)} €`;
}

/** Whole-percent change, or null when there is nothing to compare with. */
export function deltaPercent(current: number, previous: number): number | null {
  if (!previous) return null;
  return Math.round(((current - previous) / previous) * 100);
}

const isoDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHOP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const shopToday = (now = new Date()) => isoDay.format(now);

export const PRESETS = [
  { id: '7d', label: '7 days', days: 7 },
  { id: '30d', label: '30 days', days: 30 },
  { id: '90d', label: '90 days', days: 90 },
  { id: '12m', label: '12 months', days: 365 },
] as const;
export type Preset = (typeof PRESETS)[number]['id'];

/** The last N shop-local days, ending today. */
export function presetRange(preset: Preset, now = new Date()) {
  const days = PRESETS.find((p) => p.id === preset)!.days;
  const to = shopToday(now);
  const from = new Date(Date.parse(`${to}T00:00:00Z`) - (days - 1) * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return { from, to };
}

const shortDate = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** "2026-12-15" -> "15 Dec". */
export const formatDay = (iso: string) => shortDate.format(new Date(`${iso}T00:00:00Z`));
