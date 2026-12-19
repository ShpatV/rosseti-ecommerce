import { Suspense } from 'react';
import { FilterPanel } from './FilterPanel';
import { Pagination } from './Pagination';
import { ProductGrid } from './ProductGrid';
import type { ProductList } from '@/lib/catalog';
import { toSearchParams, type CatalogFilters } from '@/lib/filters';
import styles from './CatalogView.module.css';

export function CatalogView(props: {
  data: ProductList;
  filters: CatalogFilters;
  basePath: string;
}) {
  const { data, filters, basePath } = props;
  const hrefFor = (page: number) => {
    const qs = toSearchParams({ ...filters, page }).toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };
  return (
    <div className={styles.layout}>
      <Suspense>
        <FilterPanel facets={data.facets} />
      </Suspense>
      <section aria-label="Products">
        <p className="eyebrow" aria-live="polite">
          {data.total} {data.total === 1 ? 'product' : 'products'}
        </p>
        <ProductGrid products={data.items} />
        <Pagination page={data.page} totalPages={data.totalPages} hrefFor={hrefFor} />
      </section>
    </div>
  );
}
