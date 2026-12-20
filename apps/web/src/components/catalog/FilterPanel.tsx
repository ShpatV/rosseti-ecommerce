'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, useTransition } from 'react';
import type { CategoryNode, Facets } from '@/lib/catalog';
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
import { format, type Dictionary } from '@/i18n/dictionaries';
import { SmoothDetails } from '@/components/ui/SmoothDetails';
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
export function FilterPanel({
  facets,
  categories = [],
  activeCategory,
}: {
  facets: Facets;
  /** Category tree for the Category section (links, not checkboxes). */
  categories?: CategoryNode[];
  /** Slug of the category page being shown; none = all products. */
  activeCategory?: string;
}) {
  const { t, href } = useI18n();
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
  // Moving between categories keeps the sort and search, not size/colour
  // (their options differ per category).
  const keep = toSearchParams({ ...emptyFilters, sort: filters.sort, q: filters.q }).toString();
  const withSort = (path: string) => (keep ? `${path}?${keep}` : path);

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

        {active > 0 && (
          <ul className={styles.activeChips} aria-label={t.catalog.filters}>
            {[
              ...filters.sizes.map((v) => ({ v, next: toggleValue(filters, 'sizes', v) })),
              ...filters.colors.map((v) => ({ v, next: toggleValue(filters, 'colors', v) })),
              ...(filters.inStock
                ? [{ v: t.catalog.inStockOnly, next: { ...filters, inStock: false, page: 1 } }]
                : []),
            ].map(({ v, next }) => (
              <li key={v}>
                <button
                  type="button"
                  className={styles.activeChip}
                  aria-label={format(t.catalog.removeFilter, { value: v })}
                  onClick={() => go(next)}
                >
                  {v}
                  <span aria-hidden>×</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {categories.length > 0 && (
          <SmoothDetails
            open
            label={t.catalog.category}
            summary={<Summary text={t.catalog.category} />}
          >
            <nav aria-label={t.catalog.category} className={styles.categories}>
              <CategoryLinks
                nodes={[{ slug: '', name: t.nav.allProducts, imageUrl: null, children: [] }]}
                active={activeCategory ?? ''}
                linkFor={(slug) => withSort(href(slug ? `/shop/${slug}` : '/shop'))}
              />
              <CategoryLinks
                nodes={categories}
                active={activeCategory ?? ''}
                linkFor={(slug) => withSort(href(`/shop/${slug}`))}
              />
            </nav>
          </SmoothDetails>
        )}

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

        <SmoothDetails
          open
          label={t.catalog.availability}
          summary={<Summary text={t.catalog.availability} count={filters.inStock ? 1 : 0} />}
        >
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={filters.inStock}
              onChange={() => go({ ...filters, inStock: !filters.inStock, page: 1 })}
            />
            {t.catalog.inStockOnly}
          </label>
        </SmoothDetails>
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
    <SmoothDetails
      open
      label={props.legend}
      summary={<Summary text={props.legend} count={props.selected.length} />}
    >
      <fieldset className={styles.group}>
        <legend className="visually-hidden">{props.legend}</legend>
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
    </SmoothDetails>
  );
}

/** Section heading with the number of chosen options. */
function Summary({ text, count = 0 }: { text: string; count?: number }) {
  return (
    <span className={styles.summary}>
      {text}
      {count > 0 && <span className={styles.summaryCount}>{count}</span>}
    </span>
  );
}

function CategoryLinks(props: {
  nodes: CategoryNode[];
  active: string;
  linkFor: (slug: string) => string;
}) {
  return (
    <ul className={styles.categoryList}>
      {props.nodes.map((c) => (
        <li key={c.slug || 'all'}>
          <Link
            href={props.linkFor(c.slug)}
            aria-current={c.slug === props.active ? 'page' : undefined}
            className={styles.categoryLink}
          >
            {c.name}
          </Link>
          {c.children.length > 0 && <CategoryLinks {...props} nodes={c.children} />}
        </li>
      ))}
    </ul>
  );
}
