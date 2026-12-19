import Link from 'next/link';
import type { ProductSummary } from '@/lib/catalog';
import { ProductCard } from '@/components/product/ProductCard';
import styles from './ProductRail.module.css';

/** Horizontal, swipeable row of products (scroll-snap, no JS). */
export function ProductRail(props: { title: string; href: string; products: ProductSummary[] }) {
  if (!props.products.length) return null;
  const id = `rail-${props.title.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <section className="container section" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id}>{props.title}</h2>
        <Link href={props.href}>View all</Link>
      </div>
      <ul className={styles.rail}>
        {props.products.map((p) => (
          <li key={p.id} className={styles.item}>
            <ProductCard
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
    </section>
  );
}
