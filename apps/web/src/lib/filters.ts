export const SORTS = ['newest', 'price-asc', 'price-desc'] as const;
export type Sort = (typeof SORTS)[number];

export interface CatalogFilters {
  sizes: string[];
  colors: string[];
  minPriceCents?: number;
  maxPriceCents?: number;
  sort: Sort;
  q?: string;
  inStock: boolean;
  /** Only products on sale. */
  sale?: boolean;
  page: number;
}

const positiveInt = (v: string | null): number | undefined => {
  if (v === null || !/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
};

const clean = (values: string[]) =>
  values
    .map((v) => v.trim().slice(0, 30))
    .filter(Boolean)
    .slice(0, 20);

/** URL is the source of truth for filters: shareable, back-button friendly, cacheable. */
export function parseCatalogFilters(params: URLSearchParams): CatalogFilters {
  const sort = params.get('sort');
  const q = params.get('q')?.trim().slice(0, 100);
  return {
    sizes: clean(params.getAll('size')),
    colors: clean(params.getAll('color')),
    minPriceCents: positiveInt(params.get('min')),
    maxPriceCents: positiveInt(params.get('max')),
    sort: SORTS.includes(sort as Sort) ? (sort as Sort) : 'newest',
    ...(q ? { q } : {}),
    inStock: params.get('inStock') === 'true',
    ...(params.get('sale') === 'true' ? { sale: true } : {}),
    page: positiveInt(params.get('page')) ?? 1,
  };
}

export function toSearchParams(f: CatalogFilters): URLSearchParams {
  const p = new URLSearchParams();
  f.sizes.forEach((s) => p.append('size', s));
  f.colors.forEach((c) => p.append('color', c));
  if (f.minPriceCents) p.set('min', String(f.minPriceCents));
  if (f.maxPriceCents) p.set('max', String(f.maxPriceCents));
  if (f.q) p.set('q', f.q);
  if (f.inStock) p.set('inStock', 'true');
  if (f.sale) p.set('sale', 'true');
  if (f.sort !== 'newest') p.set('sort', f.sort);
  if (f.page > 1) p.set('page', String(f.page));
  return p;
}

/** Adds or removes one size/color, always going back to page 1. */
export function toggleValue(
  f: CatalogFilters,
  key: 'sizes' | 'colors',
  value: string,
): CatalogFilters {
  const current = f[key];
  const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
  return { ...f, [key]: next, page: 1 };
}

export const emptyFilters: CatalogFilters = {
  sizes: [],
  colors: [],
  sort: 'newest',
  inStock: false,
  page: 1,
};

export const hasPrice = (f: CatalogFilters) =>
  f.minPriceCents !== undefined || f.maxPriceCents !== undefined;

/** How many filters are on (sort and search are not filters). */
export const activeCount = (f: CatalogFilters) =>
  f.sizes.length + f.colors.length + (f.inStock ? 1 : 0) + (f.sale ? 1 : 0) + (hasPrice(f) ? 1 : 0);

/** Everything off; the sort and the search stay. */
export const clearFilters = (f: CatalogFilters): CatalogFilters => ({
  ...emptyFilters,
  sort: f.sort,
  ...(f.q ? { q: f.q } : {}),
});

/**
 * What stays on when moving to another category: sort, search and sale, not
 * size or colour (their options differ per category).
 */
export function pathKeeping(f: CatalogFilters, path: string): string {
  const qs = toSearchParams({ ...emptyFilters, sort: f.sort, q: f.q, sale: f.sale }).toString();
  return qs ? `${path}?${qs}` : path;
}
