import { format, type Dictionary } from '@/i18n/dictionaries';
import type { Facets } from './catalog';
import { emptyFilters, toSearchParams, type CatalogFilters } from './filters';

export interface QuickFilter {
  /** Unlocalized path; pass it through `href()`. */
  href: string;
  label: string;
}

const PRICE_UNDER_CENTS = 100_00;
const PRICE_FROM_CENTS = 200_00;
const MAX_SIZES = 3;

const shop = (f: Partial<CatalogFilters>) =>
  `/shop?${toSearchParams({ ...emptyFilters, ...f }).toString()}`;

/**
 * One-tap shortcuts into the filtered shop, built from the live facets so none
 * of them can lead to an empty page.
 */
export function quickFilters(facets: Facets, t: Dictionary): QuickFilter[] {
  const { min, max } = facets.priceCents;
  if (min === null || max === null) return [];

  // The sizes most products come in, back in shopper order (the API's order).
  const common = [...facets.sizes].sort((a, b) => b.count - a.count).slice(0, MAX_SIZES);
  const sizes = facets.sizes.filter((s) => common.includes(s));

  return [
    // "newest" is the default sort, so toSearchParams would leave it out.
    { href: '/shop?sort=newest', label: t.nav.newArrivals },
    ...(min <= PRICE_UNDER_CENTS && max > PRICE_UNDER_CENTS
      ? [
          {
            href: shop({ maxPriceCents: PRICE_UNDER_CENTS }),
            label: format(t.catalog.priceUnder, { max: PRICE_UNDER_CENTS / 100 }),
          },
        ]
      : []),
    ...(max >= PRICE_FROM_CENTS && min < PRICE_FROM_CENTS
      ? [
          {
            href: shop({ minPriceCents: PRICE_FROM_CENTS }),
            label: format(t.catalog.priceOver, { min: PRICE_FROM_CENTS / 100 }),
          },
        ]
      : []),
    ...sizes.map((s) => ({
      href: shop({ sizes: [s.value] }),
      label: format(t.home.sizeFilter, { size: s.value }),
    })),
  ];
}
