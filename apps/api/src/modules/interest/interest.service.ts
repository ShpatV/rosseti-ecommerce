import type { PrismaClient } from '../../db/client.js';
import { previousRange, type DateRange } from '../reports/reports.schemas.js';
import type { InterestRepository } from './interest.repository.js';
import { periodsOf, type ProductView } from './interest.schemas.js';

export const FLUSH_EVERY_MS = 5_000;
/** Made-up slugs must not fill the memory between two saves. */
const MAX_KEYS = 10_000;
const HOUR = 3_600_000;
const TOP_PRODUCTS = 15;

/**
 * What shoppers look at, as totals only. Views are added up in memory and
 * saved every few seconds, so a drop with thousands of shoppers on one product
 * is a single row update, not thousands queueing for it. A crash loses at most
 * those few seconds of counts.
 */
export class InterestService {
  private views = new Map<string, number>();
  private pairs = new Map<string, number>();

  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: InterestRepository,
  ) {}

  record({ slug, previous }: ProductView, at = new Date()): void {
    const hour = new Date(Math.floor(at.getTime() / HOUR) * HOUR).toISOString();
    add(this.views, `${slug} ${hour}`);
    for (const other of new Set(previous)) {
      if (other !== slug) add(this.pairs, [slug, other].sort().join(' '));
    }
  }

  async flush(): Promise<void> {
    const { views, pairs } = this;
    if (!views.size) return;
    this.views = new Map();
    this.pairs = new Map();
    await this.prisma.$transaction(async (tx) => {
      await this.repo.addViews(tx, entries(views));
      if (pairs.size) await this.repo.addPairs(tx, entries(pairs));
    });
  }

  async report(range: DateRange) {
    const { days, periods } = periodsOf(range);
    const [products, categories, hourRows, previousViews] = await Promise.all([
      this.repo.byProduct(this.prisma, range, days, TOP_PRODUCTS),
      this.repo.byCategory(this.prisma, range, days),
      this.repo.byHour(this.prisma, range),
      this.repo.total(this.prisma, previousRange(range)),
    ]);
    // Rows are weekdays from Monday, columns the hours of the day.
    const hours = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    for (const h of hourRows) hours[h.weekday - 1]![h.hour] = h.views;

    return {
      range,
      periods,
      totalViews: hourRows.reduce((sum, h) => sum + h.views, 0),
      previousViews,
      products: toGrid(products, periods.length),
      categories: toGrid(categories, periods.length),
      hours,
    };
  }
}

function add(map: Map<string, number>, key: string) {
  const n = map.get(key);
  if (n === undefined && map.size >= MAX_KEYS) return;
  map.set(key, (n ?? 0) + 1);
}

const entries = (map: Map<string, number>) =>
  [...map].map(([key, count]) => {
    const [first, second] = key.split(' ') as [string, string];
    return { first, second, count };
  });

/** Rows arrive most viewed first, one per item and period. */
function toGrid(
  rows: { id: string | null; name: string; period: number; views: number }[],
  periods: number,
) {
  const grid = new Map<
    string | null,
    { id: string | null; name: string; views: number[]; total: number }
  >();
  for (const r of rows) {
    if (!grid.has(r.id)) {
      grid.set(r.id, { id: r.id, name: r.name, views: Array<number>(periods).fill(0), total: 0 });
    }
    const item = grid.get(r.id)!;
    item.views[r.period] = r.views;
    item.total += r.views;
  }
  return [...grid.values()];
}
