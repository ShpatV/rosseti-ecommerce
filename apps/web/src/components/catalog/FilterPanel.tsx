'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { Facets } from '@/lib/catalog';
import {
  emptyFilters,
  parseCatalogFilters,
  SORTS,
  toggleValue,
  toSearchParams,
  type CatalogFilters,
  type Sort,
} from '@/lib/filters';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { Dictionary } from '@/i18n/dictionaries';
import { swatchFor } from '@/lib/swatches';
import styles from './FilterPanel.module.css';

const sortLabels = (t: Dictionary): Record<Sort, string> => ({
  newest: t.catalog.newest,
  'price-asc': t.catalog.priceAsc,
  'price-desc': t.catalog.priceDesc,
});

/**
 * Faceted filters. The URL is the single source of truth, so filtered views
 * are shareable (Instagram links), cacheable and work with the back button.
 */
export function FilterPanel({ facets }: { facets: Facets }) {
  const { t } = useI18n();
  const SORT_LABELS = sortLabels(t);
  const router = useRouter();
  const pathname = usePathname();
  const filters = parseCatalogFilters(new URLSearchParams(useSearchParams().toString()));
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);

  const go = (next: CatalogFilters) => {
    const qs = toSearchParams(next).toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const active = filters.sizes.length + filters.colors.length + (filters.inStock ? 1 : 0);

  // Mobile: collapsed behind a "Filter" button so products stay above the fold.
  // Desktop: always-visible sidebar (CSS ignores the toggle from 900px up).
  return (
    <aside className={styles.panel} aria-label={t.catalog.filters} aria-busy={pending}>
      <button
        type="button"
        className={styles.toggleButton}
        aria-expanded={open}
        aria-controls="filter-body"
        onClick={() => setOpen((o) => !o)}
      >
        {t.catalog.filterSort}
        {active > 0 ? ` (${active})` : ''}
      </button>
      <div id="filter-body" className={open ? styles.bodyOpen : styles.body}>
        <div className={styles.row}>
          <label className={styles.sort}>
            <span className="eyebrow">{t.catalog.sort}</span>
            <select
              value={filters.sort}
              onChange={(e) => go({ ...filters, sort: e.target.value as Sort, page: 1 })}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
          {active > 0 && (
            <button
              type="button"
              className={styles.clear}
              onClick={() => go({ ...emptyFilters, sort: filters.sort })}
            >
              {t.catalog.clearAll}
            </button>
          )}
        </div>

        <FacetGroup
          legend={t.catalog.size}
          facets={facets.sizes}
          selected={filters.sizes}
          onToggle={(v) => go(toggleValue(filters, 'sizes', v))}
          chips
        />
        <FacetGroup
          swatches
          legend={t.catalog.color}
          facets={facets.colors}
          selected={filters.colors}
          onToggle={(v) => go(toggleValue(filters, 'colors', v))}
        />

        <label className={styles.toggle}>
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={() => go({ ...filters, inStock: !filters.inStock, page: 1 })}
          />
          {t.catalog.inStockOnly}
        </label>
      </div>
    </aside>
  );
}

function FacetGroup(props: {
  /** Show a colour dot before each value (colour facet). */
  swatches?: boolean;
  legend: string;
  facets: { value: string; count: number }[];
  selected: string[];
  onToggle: (value: string) => void;
  chips?: boolean;
}) {
  if (!props.facets.length) return null;
  return (
    <fieldset className={styles.group}>
      <legend className="eyebrow">{props.legend}</legend>
      <div className={props.chips ? styles.chips : styles.list}>
        {props.facets.map((f) => (
          <label key={f.value} className={props.chips ? styles.chip : styles.option}>
            <input
              type="checkbox"
              checked={props.selected.includes(f.value)}
              onChange={() => props.onToggle(f.value)}
            />
            {props.swatches && (
              <span
                aria-hidden
                className={styles.swatch}
                style={{ background: swatchFor(f.value) ?? 'var(--color-surface-muted)' }}
              />
            )}
            <span>
              {f.value}
              <span className={styles.count}>({f.count})</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
