import type { ProductSummary } from '@/lib/catalog';
import { ProductCard } from '@/components/product/ProductCard';
import styles from './ProductGrid.module.css';

export function ProductGrid({ products }: { products: ProductSummary[] }) {
  if (!products.length) {
    return (
      <div className={styles.empty}>
        <p>No products match these filters.</p>
        <p className="eyebrow">Try removing a size or color.</p>
      </div>
    );
  }
  return (
    <ul className={styles.grid}>
      {products.map((p, i) => (
        <li key={p.id}>
          <ProductCard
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
