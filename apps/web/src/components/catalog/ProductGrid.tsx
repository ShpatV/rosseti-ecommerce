import Link from 'next/link';
import type { CategoryNode, ProductSummary } from '@/lib/catalog';
import { format } from '@/i18n/dictionaries';
import { ProductCard } from '@/components/product/ProductCard';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './ProductGrid.module.css';

export function ProductGrid({
  products,
  locale,
  query,
  categories = [],
  clearHref,
}: {
  products: ProductSummary[];
  locale?: Locale;
  /** The search text, for a "no results" message that names it. */
  query?: string;
  /** Suggested when a search finds nothing. */
  categories?: CategoryNode[];
  /** Where "Clear all filters" goes when filters emptied the list. */
  clearHref?: string;
}) {
  const { t, href } = translator(locale);
  if (!products.length) {
    if (query) {
      return (
        <div className={styles.empty}>
          <p>{format(t.catalog.noResults, { q: query })}</p>
          <p className="eyebrow">{t.catalog.noResultsHint}</p>
          <ul className={styles.chips}>
            {categories.slice(0, 6).map((c) => (
              <li key={c.slug}>
                <Link href={href(`/shop/${c.slug}`)}>{c.name}</Link>
              </li>
            ))}
          </ul>
        </div>
      );
    }
    return (
      <div className={styles.empty}>
        <p>{t.catalog.empty}</p>
        <p className="eyebrow">{t.catalog.emptyHint}</p>
        {clearHref && (
          <Link href={href(clearHref)} className="btn btn-outline">
            {t.catalog.clearFilters}
          </Link>
        )}
      </div>
    );
  }
  return (
    <ul className={styles.grid}>
      {products.map((p, i) => (
        <li key={p.id} className={styles.item} style={{ '--i': i % 8 } as React.CSSProperties}>
          <ProductCard
            locale={locale}
            // The first row is above the fold: load it eagerly for a fast LCP.
            priority={i < 4}
            product={{
              slug: p.slug,
              name: p.name,
              priceCents: p.priceCents,
              imageUrl: p.imageUrl ?? '/placeholder.svg',
              hoverImageUrl: p.hoverImageUrl ?? undefined,
              inStock: p.inStock,
              colors: p.colors,
            }}
          />
        </li>
      ))}
    </ul>
  );
}
