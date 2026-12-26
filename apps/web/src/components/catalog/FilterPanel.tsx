'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { CategoryNode, Facet, Facets } from '@/lib/catalog';
import { groupSizes, type SizeGroupKind } from '@/lib/size-groups';
import { activeCount, clearFilters, pathKeeping, toggleValue } from '@/lib/filters';
import { Icon } from '@/components/ui/Icon';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format, plural, type Dictionary } from '@/i18n/dictionaries';
import { colorName } from '@/lib/color-names';
import { SmoothDetails } from '@/components/ui/SmoothDetails';
import { ColorSwatch } from '@/components/ui/ColorSwatch';
import { priceLabel } from './ActiveFilters';
import { useFilters } from './FilterProvider';
import { SortSelect } from './SortSelect';
import styles from './FilterPanel.module.css';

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
  const { t, href, locale } = useI18n();
  const { filters, go, pending } = useFilters();
  const [open, setOpen] = useState(false);
  const active = activeCount(filters);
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
  // Sizes and colours mean something within one kind of product (a shirt's M is
  // not a shoe's 42), so "All products" asks for the category first. A search
  // is narrow already, and a filter that is on can always be changed.
  const narrowed = !!activeCategory || !!filters.q;
  const showSizes = narrowed || filters.sizes.length > 0;
  const showColors = narrowed || filters.colors.length > 0;
  const linkFor = (slug: string) => pathKeeping(filters, href(slug ? `/shop/${slug}` : '/shop'));
  const counts = !filters.q && !filters.sale;

  // Mobile: a drawer behind a "Filters" button that stays in reach while scrolling.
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
          {t.catalog.filters}
          {active > 0 && (
            <span className={styles.summaryCount}>
              <span className="visually-hidden">, </span>
              {active}
            </span>
          )}
        </button>
        <SortSelect />
      </div>
      <div className={styles.scrim} data-open={open || undefined} aria-hidden onClick={close} />
      <div
        id="filter-body"
        className={open ? styles.bodyOpen : styles.body}
        {...(open ? { role: 'dialog', 'aria-modal': true, 'aria-label': t.catalog.filters } : {})}
      >
        {/* Head and foot stay in place while the drawer slides away. */}
        <div className={styles.drawerHead}>
          <p className={styles.drawerTitle}>{t.catalog.filters}</p>
          <button
            type="button"
            className={styles.drawerClose}
            aria-label={t.catalog.closeFilters}
            onClick={close}
          >
            <Icon name="close" size={22} />
          </button>
        </div>
        {categories.length > 0 && (
          <div className={styles.categorySection}>
            <SmoothDetails
              open
              label={t.catalog.category}
              summary={<Summary text={t.catalog.category} />}
            >
              <nav aria-label={t.catalog.category} className={styles.categories}>
                <CategoryLinks
                  nodes={[{ slug: '', name: t.nav.allProducts, imageUrl: null, children: [] }]}
                  active={activeCategory ?? ''}
                  linkFor={linkFor}
                />
                <CategoryLinks
                  nodes={categories}
                  active={activeCategory ?? ''}
                  linkFor={linkFor}
                  counts={counts}
                />
              </nav>
            </SmoothDetails>
          </div>
        )}
        {!narrowed && categories.length > 0 && (
          <p className={styles.hint}>{t.catalog.pickCategory}</p>
        )}

        {showSizes && (
          <SizeGroups
            t={t}
            facets={facets.sizes}
            selected={filters.sizes}
            onToggle={(v) => go(toggleValue(filters, 'sizes', v))}
          />
        )}
        {showColors && (
          <ColorOptions
            t={t}
            legend={t.catalog.color}
            facets={facets.colors}
            selected={filters.colors}
            labelFor={(v) => colorName(v, locale)}
            onToggle={(v) => go(toggleValue(filters, 'colors', v))}
          />
        )}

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
          summary={
            <Summary
              text={t.catalog.availability}
              count={(filters.inStock ? 1 : 0) + (filters.sale ? 1 : 0)}
            />
          }
        >
          <label className={styles.toggle}>
            <input
              type="checkbox"
              checked={filters.inStock}
              onChange={() => go({ ...filters, inStock: !filters.inStock, page: 1 })}
            />
            {t.catalog.inStockOnly}
          </label>
          {(filters.sale || typeof facets.sale === 'number') && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={!!filters.sale}
                disabled={!filters.sale && facets.sale === 0}
                onChange={() => go({ ...filters, sale: filters.sale ? undefined : true, page: 1 })}
              />
              <span>
                {t.sale.only}{' '}
                {typeof facets.sale === 'number' && (
                  <span className={styles.count}>({facets.sale})</span>
                )}
              </span>
            </label>
          )}
        </SmoothDetails>

        <div className={styles.drawerFoot}>
          {active > 0 && (
            <button
              type="button"
              className={styles.drawerClear}
              onClick={() => go(clearFilters(filters))}
            >
              {t.catalog.clearAll}
            </button>
          )}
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

/** Colours shown before "Show all". */
const COLORS_SHOWN = 6;

/** Colour dots with names; a long list folds behind "Show all". */
function ColorOptions(props: {
  t: Dictionary;
  legend: string;
  facets: Facet[];
  selected: string[];
  /** The colour's name in the shopper's language; the URL keeps the stored one. */
  labelFor: (value: string) => string;
  onToggle: (value: string) => void;
}) {
  const { t } = props;
  const [all, setAll] = useState(false);
  if (!props.facets.length) return null;
  // Folded: the first colours that lead somewhere, and every chosen one.
  const useful = props.facets.filter((f) => f.count > 0);
  const first = new Set(
    (useful.length > COLORS_SHOWN + 1 ? useful.slice(0, COLORS_SHOWN) : useful).map((f) => f.value),
  );
  const folded = props.facets.filter((f) => first.has(f.value) || props.selected.includes(f.value));
  const long = folded.length < props.facets.length;
  const shown = all ? props.facets : folded;
  return (
    <SmoothDetails
      open
      label={props.legend}
      summary={<Summary text={props.legend} count={props.selected.length} />}
    >
      <fieldset className={styles.group}>
        <legend className="visually-hidden">{props.legend}</legend>
        <div className={styles.list}>
          {shown.map((f) => {
            const checked = props.selected.includes(f.value);
            return (
              <label key={f.value} className={styles.option}>
                <input
                  type="checkbox"
                  className="visually-hidden"
                  value={f.value}
                  checked={checked}
                  disabled={f.count === 0 && !checked}
                  onChange={() => props.onToggle(f.value)}
                />
                <ColorSwatch name={f.value} size="sm" className={styles.swatch} />
                <span className={styles.optionText}>
                  {props.labelFor(f.value)} <span className={styles.count}>({f.count})</span>
                </span>
              </label>
            );
          })}
        </div>
        {long && (
          <button
            type="button"
            className={styles.more}
            aria-expanded={all}
            onClick={() => setAll((v) => !v)}
          >
            {all ? t.catalog.showLess : format(t.catalog.showAll, { count: props.facets.length })}
          </button>
        )}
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
              {g.sizes.map((f) => {
                const checked = props.selected.includes(f.value);
                return (
                  <label key={f.value} className={styles.chip}>
                    <input
                      type="checkbox"
                      value={f.value}
                      checked={checked}
                      disabled={f.count === 0 && !checked}
                      onChange={() => props.onToggle(f.value)}
                    />
                    <span>
                      {f.value} <span className={styles.count}>({f.count})</span>
                    </span>
                  </label>
                );
              })}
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
  const steps = presets.map((p) => p * 100);
  const ranges = [undefined, ...steps].map((lo, i) => [lo, steps[i]] as const);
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
              className="input"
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
              className="input"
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
            {ranges.map(([lo, hi]) => {
              const on = lo === props.min && hi === props.max;
              return (
                <button
                  key={`${lo}-${hi}`}
                  type="button"
                  aria-pressed={on}
                  // Pressing the chosen one again takes it off.
                  onClick={() => (on ? props.onApply() : props.onApply(lo, hi))}
                >
                  {priceLabel(t, lo, hi)}
                </button>
              );
            })}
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
  /** Show how many products each one holds. */
  counts?: boolean;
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
            {c.name}{' '}
            {props.counts && c.productCount !== undefined && (
              <span className={styles.count}>({c.productCount})</span>
            )}
          </Link>
          {c.children.length > 0 && <CategoryLinks {...props} nodes={c.children} />}
        </li>
      ))}
    </ul>
  );
}
