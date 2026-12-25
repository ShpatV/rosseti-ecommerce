'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, useTransition } from 'react';
import { startNavigationProgress } from '@/components/layout/NavigationProgress';
import type { CategoryNode, Facet, Facets } from '@/lib/catalog';
import { groupSizes, type SizeGroupKind } from '@/lib/size-groups';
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
import { format, plural, type Dictionary } from '@/i18n/dictionaries';
import { SmoothDetails } from '@/components/ui/SmoothDetails';
import { ColorSwatch } from '@/components/ui/ColorSwatch';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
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
  total,
}: {
  facets: Facets;
  /** Products matching now: shown on the drawer's close button. */
  total?: number;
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
    // Same URL: nothing to load, and a progress bar would wait for a change that never comes.
    if (qs === toSearchParams(filters).toString()) return;
    startNavigationProgress();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const hasPrice = filters.minPriceCents !== undefined || filters.maxPriceCents !== undefined;
  const active =
    filters.sizes.length + filters.colors.length + (filters.inStock ? 1 : 0) + (hasPrice ? 1 : 0);
  const euros = (c?: number) => (c === undefined ? undefined : Math.round(c / 100));
  const priceLabel =
    filters.minPriceCents !== undefined && filters.maxPriceCents !== undefined
      ? format(t.catalog.priceRange, {
          min: euros(filters.minPriceCents)!,
          max: euros(filters.maxPriceCents)!,
        })
      : filters.maxPriceCents !== undefined
        ? format(t.catalog.priceUnder, { max: euros(filters.maxPriceCents)! })
        : format(t.catalog.priceOver, { min: euros(filters.minPriceCents) ?? 0 });
  const toggleRef = useRef<HTMLButtonElement>(null);
  const close = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };
  // Drawer open on a phone: lock the page behind it; Escape closes.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);
  // Moving between categories keeps the sort and search, not size/colour
  // (their options differ per category).
  const keep = toSearchParams({ ...emptyFilters, sort: filters.sort, q: filters.q }).toString();
  const withSort = (path: string) => (keep ? `${path}?${keep}` : path);

  // Mobile: collapsed behind a "Filter" button so products stay above the fold.
  // Desktop: always-visible sidebar (CSS ignores the toggle from 900px up).
  return (
    <aside className={styles.panel} aria-label={t.catalog.filters} aria-busy={pending}>
      <div className={styles.toggleBar}>
        <button
          ref={toggleRef}
          type="button"
          className={styles.toggleButton}
          aria-expanded={open}
          aria-controls="filter-body"
          onClick={() => setOpen((o) => !o)}
        >
          <svg aria-hidden viewBox="0 0 20 20" width="16" height="16">
            <path d="M3 5h14M6 10h8M8.5 15h3" stroke="currentColor" strokeWidth="1.5" fill="none" />
          </svg>
          {t.catalog.filterSort}
          {active > 0 && (
            <span className={styles.summaryCount}>
              <span className="visually-hidden">, </span>
              {active}
            </span>
          )}
        </button>
      </div>
      <div className={styles.scrim} data-open={open || undefined} aria-hidden onClick={close} />
      <div
        id="filter-body"
        className={open ? styles.bodyOpen : styles.body}
        {...(open
          ? { role: 'dialog', 'aria-modal': true, 'aria-label': t.catalog.filterSort }
          : {})}
      >
        {/* Head and foot stay in place while the drawer slides away. */}
        <div className={styles.drawerHead}>
          <p className={styles.drawerTitle}>{t.catalog.filterSort}</p>
          <button
            type="button"
            className={styles.drawerClose}
            aria-label={t.catalog.closeFilters}
            onClick={close}
          >
            ×
          </button>
        </div>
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

        <Collapse>
          {active > 0 && (
            <ul className={styles.activeChips} aria-label={t.catalog.filters}>
              <Presence>
                {[
                  ...filters.sizes.map((v) => ({ v, next: toggleValue(filters, 'sizes', v) })),
                  ...filters.colors.map((v) => ({ v, next: toggleValue(filters, 'colors', v) })),
                  ...(filters.inStock
                    ? [{ v: t.catalog.inStockOnly, next: { ...filters, inStock: false, page: 1 } }]
                    : []),
                  ...(hasPrice
                    ? [
                        {
                          v: priceLabel,
                          next: {
                            ...filters,
                            minPriceCents: undefined,
                            maxPriceCents: undefined,
                            page: 1,
                          },
                        },
                      ]
                    : []),
                ].map(({ v, next }) => (
                  <Ease key={v} as="li" kind="fade">
                    <button
                      type="button"
                      className={styles.activeChip}
                      aria-label={format(t.catalog.removeFilter, { value: v })}
                      onClick={() => go(next)}
                    >
                      {v}
                      <span aria-hidden>×</span>
                    </button>
                  </Ease>
                ))}
              </Presence>
            </ul>
          )}
        </Collapse>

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

        <SizeGroups
          t={t}
          facets={facets.sizes}
          selected={filters.sizes}
          onToggle={(v) => go(toggleValue(filters, 'sizes', v))}
        />
        <FacetGroup
          swatches
          legend={t.catalog.color}
          facets={facets.colors}
          selected={filters.colors}
          onToggle={(v) => go(toggleValue(filters, 'colors', v))}
        />

        <PriceRange
          t={t}
          bounds={facets.priceCents}
          min={filters.minPriceCents}
          max={filters.maxPriceCents}
          onApply={(minPriceCents, maxPriceCents) =>
            go({ ...filters, minPriceCents, maxPriceCents, page: 1 })
          }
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

        <div className={styles.drawerFoot}>
          <button type="button" className={styles.showResults} onClick={close}>
            {total === undefined
              ? t.catalog.closeFilters
              : plural(total, t.catalog.showOne, t.catalog.showOther)}
          </button>
        </div>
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
                value={f.value}
                checked={props.selected.includes(f.value)}
                onChange={() => props.onToggle(f.value)}
              />
              {props.swatches && <ColorSwatch name={f.value} size="sm" className={styles.swatch} />}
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

/** Sizes in size-chart groups (S–XXL, EU numbers, others), each as chips. */
function SizeGroups(props: {
  t: Dictionary;
  facets: Facet[];
  selected: string[];
  onToggle: (value: string) => void;
}) {
  const { t } = props;
  if (!props.facets.length) return null;
  const groups = groupSizes(props.facets);
  const names: Record<SizeGroupKind, string> = {
    letter: t.catalog.sizeLetters,
    numeric: t.catalog.sizeNumeric,
    other: t.catalog.sizeOther,
  };
  return (
    <SmoothDetails
      open
      label={t.catalog.size}
      summary={<Summary text={t.catalog.size} count={props.selected.length} />}
    >
      <div className={styles.sizeGroups}>
        {groups.map((g) => (
          <fieldset key={g.kind} className={styles.group}>
            <legend className={groups.length > 1 ? styles.subLegend : 'visually-hidden'}>
              {names[g.kind]}
            </legend>
            <div className={styles.chips}>
              {g.sizes.map((f) => (
                <label key={f.value} className={styles.chip}>
                  <input
                    type="checkbox"
                    value={f.value}
                    checked={props.selected.includes(f.value)}
                    onChange={() => props.onToggle(f.value)}
                  />
                  <span>
                    {f.value}
                    <span className={styles.count}>({f.count})</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </SmoothDetails>
  );
}

/** Price in whole euros: two fields and quick presets; the URL holds cents. */
function PriceRange(props: {
  t: Dictionary;
  bounds: { min: number | null; max: number | null };
  min?: number;
  max?: number;
  onApply: (min?: number, max?: number) => void;
}) {
  const { t } = props;
  const floor = Math.floor((props.bounds.min ?? 0) / 100);
  const ceil = Math.ceil((props.bounds.max ?? 0) / 100);
  const [min, setMin] = useState(props.min ? String(props.min / 100) : '');
  const [max, setMax] = useState(props.max ? String(props.max / 100) : '');
  useEffect(() => {
    setMin(props.min ? String(props.min / 100) : '');
    setMax(props.max ? String(props.max / 100) : '');
  }, [props.min, props.max]);
  if (props.bounds.max === null && props.min === undefined && props.max === undefined) return null;

  const cents = (v: string) => {
    const n = Number(v.replace(',', '.'));
    return v.trim() && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : undefined;
  };
  // Read the boxes themselves: text typed before the page became interactive
  // is in the DOM but never reached React state.
  const apply = (form: HTMLFormElement) => {
    const box = (name: string) => (form.elements.namedItem(name) as HTMLInputElement).value;
    let lo = cents(box('min'));
    let hi = cents(box('max'));
    if (lo !== undefined && hi !== undefined && lo > hi) [lo, hi] = [hi, lo];
    props.onApply(lo, hi);
  };
  // Presets that split this listing's own price span.
  const presets = [50, 100, 200, 300].filter((p) => p > floor && p < ceil).slice(0, 3);
  const count = props.min !== undefined || props.max !== undefined ? 1 : 0;

  return (
    <SmoothDetails
      open
      label={t.catalog.price}
      summary={<Summary text={t.catalog.price} count={count} />}
    >
      <form
        className={styles.price}
        onSubmit={(e) => {
          e.preventDefault();
          apply(e.currentTarget);
        }}
      >
        <div className={styles.priceInputs}>
          <label>
            <input
              name="min"
              inputMode="decimal"
              aria-label={t.catalog.priceMin}
              placeholder={`€${floor}`}
              value={min}
              onChange={(e) => setMin(e.target.value)}
            />
          </label>
          <span aria-hidden>–</span>
          <label>
            <input
              name="max"
              inputMode="decimal"
              aria-label={t.catalog.priceMax}
              placeholder={`€${ceil}`}
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
          </label>
          <button type="submit" className={styles.applyPrice}>
            {t.catalog.applyPrice}
          </button>
        </div>
        {presets.length > 0 && (
          <div className={styles.presets}>
            <button type="button" onClick={() => props.onApply(undefined, presets[0]! * 100)}>
              {format(t.catalog.priceUnder, { max: presets[0]! })}
            </button>
            {presets.slice(1).map((p, i) => (
              <button
                key={p}
                type="button"
                onClick={() => props.onApply(presets[i]! * 100, p * 100)}
              >
                {format(t.catalog.priceRange, { min: presets[i]!, max: p })}
              </button>
            ))}
            <button
              type="button"
              onClick={() => props.onApply(presets[presets.length - 1]! * 100, undefined)}
            >
              {format(t.catalog.priceOver, { min: presets[presets.length - 1]! })}
            </button>
          </div>
        )}
      </form>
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
