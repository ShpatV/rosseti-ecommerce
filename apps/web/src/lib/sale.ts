/** Whole percent off, rounded down so a badge never promises more than the price gives. */
export function salePercent(priceCents: number, wasPriceCents?: number | null): number | null {
  if (!wasPriceCents || wasPriceCents <= priceCents) return null;
  return Math.floor(((wasPriceCents - priceCents) * 100) / wasPriceCents) || null;
}

/**
 * Last day of a sale as "31.01.2027", in Kosovo time. A sale that ends at midnight ends on
 * the day before. Built from parts, so server and browser always agree.
 */
export function lastDay(endsAt: string): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Belgrade',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).formatToParts(new Date(Date.parse(endsAt) - 1));
  const of = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${of('day')}.${of('month')}.${of('year')}`;
}
