import type { ProductSummary } from '@/lib/catalog';
import { ProductCard } from '@/components/product/ProductCard';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './ProductGrid.module.css';

export function ProductGrid({ products, locale }: { products: ProductSummary[]; locale?: Locale }) {
  const { t } = translator(locale);
  if (!products.length) {
    return (
      <div className={styles.empty}>
        <p>{t.catalog.empty}</p>
        <p className="eyebrow">{t.catalog.emptyHint}</p>
      </div>
    );
  }
  return (
    <ul className={styles.grid}>
      {products.map((p, i) => (
        <li key={p.id}>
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
            }}
          />
        </li>
      ))}
    </ul>
  );
}
