'use client';

import { Icon } from '@/components/ui/Icon';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { format, type Dictionary } from '@/i18n/dictionaries';
import { colorName } from '@/lib/color-names';
import { activeCount, clearFilters, hasPrice, toggleValue } from '@/lib/filters';
import { useFilters } from './FilterProvider';
import { SortSelect } from './SortSelect';
import styles from './ActiveFilters.module.css';

export function priceLabel(t: Dictionary, min?: number, max?: number): string {
  const euros = (cents: number) => Math.round(cents / 100);
  if (min !== undefined && max !== undefined) {
    return format(t.catalog.priceRange, { min: euros(min), max: euros(max) });
  }
  return max !== undefined
    ? format(t.catalog.priceUnder, { max: euros(max) })
    : format(t.catalog.priceOver, { min: euros(min ?? 0) });
}

/**
 * Above the products: how many there are, the sort (computers; phones have it
 * beside the Filters button) and what is filtered, each removable in one tap.
 */
export function ActiveFilters({
  children,
}: {
  /** The product count, rendered on the server. */
  children: React.ReactNode;
}) {
  const { t, locale } = useI18n();
  const { filters, go } = useFilters();
  const chips = [
    ...filters.sizes.map((v) => ({
      key: `size-${v}`,
      label: v,
      next: toggleValue(filters, 'sizes', v),
    })),
    ...filters.colors.map((v) => ({
      key: `color-${v}`,
      label: colorName(v, locale),
      next: toggleValue(filters, 'colors', v),
    })),
    ...(hasPrice(filters)
      ? [
          {
            key: 'price',
            label: priceLabel(t, filters.minPriceCents, filters.maxPriceCents),
            next: { ...filters, minPriceCents: undefined, maxPriceCents: undefined, page: 1 },
          },
        ]
      : []),
    ...(filters.inStock
      ? [
          {
            key: 'stock',
            label: t.catalog.inStockOnly,
            next: { ...filters, inStock: false, page: 1 },
          },
        ]
      : []),
    ...(filters.sale
      ? [{ key: 'sale', label: t.sale.only, next: { ...filters, sale: undefined, page: 1 } }]
      : []),
  ];

  return (
    <div className={styles.bar}>
      <div className={styles.top}>
        {children}
        <div className={styles.sort}>
          <SortSelect />
        </div>
      </div>
      <Collapse>
        {activeCount(filters) > 0 && (
          <div className={styles.row}>
            <ul className={styles.chips} aria-label={t.catalog.activeFilters}>
              <Presence>
                {chips.map(({ key, label, next }) => (
                  <Ease key={key} as="li" kind="fade">
                    <button
                      type="button"
                      className={styles.chip}
                      aria-label={format(t.catalog.removeFilter, { value: label })}
                      onClick={() => go(next)}
                    >
                      {label}
                      <Icon name="close" size={14} />
                    </button>
                  </Ease>
                ))}
              </Presence>
            </ul>
            <button
              type="button"
              className={styles.clear}
              onClick={() => go(clearFilters(filters))}
            >
              {t.catalog.clearAll}
            </button>
          </div>
        )}
      </Collapse>
    </div>
  );
}
