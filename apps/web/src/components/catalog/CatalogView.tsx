import { Suspense } from 'react';
import { FilterPanel } from './FilterPanel';
import { Pagination } from './Pagination';
import { ProductGrid } from './ProductGrid';
import type { CategoryNode, ProductList } from '@/lib/catalog';
import { toSearchParams, type CatalogFilters } from '@/lib/filters';
import type { Locale } from '@/i18n/config';
import { plural } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import styles from './CatalogView.module.css';

export function CatalogView(props: {
  data: ProductList;
  filters: CatalogFilters;
  basePath: string;
  locale?: Locale;
  /** Suggested when a search finds nothing. */
  categories?: CategoryNode[];
  /** Category tree for the filter's Category section. */
  navCategories?: CategoryNode[];
  activeCategory?: string;
}) {
  const { data, filters, basePath, locale, categories, navCategories, activeCategory } = props;
  const filtered =
    filters.sizes.length > 0 ||
    filters.colors.length > 0 ||
    filters.inStock ||
    filters.minPriceCents !== undefined ||
    filters.maxPriceCents !== undefined;
  // Keep the search, drop the filters.
  const clearQs = filters.q ? `?q=${encodeURIComponent(filters.q)}` : '';
  const { t } = translator(locale);
  const hrefFor = (page: number) => {
    const qs = toSearchParams({ ...filters, page }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <div className={styles.layout}>
      <Suspense>
        <FilterPanel
          facets={data.facets}
          total={data.total}
          categories={navCategories}
          activeCategory={activeCategory}
        />
      </Suspense>
      <section aria-labelledby="catalog-products">
        {/* Keeps the outline h1 > h2 > h3 (product names) for assistive tech. */}
        <h2 id="catalog-products" className="visually-hidden">
          {t.catalog.productsLabel}
        </h2>
        <p className="eyebrow" aria-live="polite">
          {plural(data.total, t.catalog.productsOne, t.catalog.productsOther)}
        </p>
        <ProductGrid
          products={data.items}
          locale={locale}
          query={filtered ? undefined : filters.q}
          categories={categories}
          clearHref={filtered ? `${basePath}${clearQs}` : undefined}
        />
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          hrefFor={hrefFor}
          locale={locale}
        />
      </section>
    </div>
  );
}
