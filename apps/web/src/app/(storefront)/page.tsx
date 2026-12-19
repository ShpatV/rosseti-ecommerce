import Link from 'next/link';
import { ProductGrid } from '@/components/catalog/ProductGrid';
import { listProducts } from '@/lib/catalog';
import { emptyFilters } from '@/lib/filters';

// Rendered per request; the product data itself is cached for 60s.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const latest = await listProducts(emptyFilters).catch(() => null);
  return (
    <>
      <section style={{ padding: 'var(--space-16) 0' }}>
        <p className="eyebrow">New collection</p>
        <h1 style={{ fontSize: 'var(--text-2xl)', margin: 'var(--space-2) 0 var(--space-6)' }}>
          Rosseti
        </h1>
        <Link href="/shop">Shop the drop</Link>
      </section>
      {latest && latest.items.length > 0 && (
        <section aria-labelledby="new-in">
          <h2 id="new-in" className="eyebrow">
            New in
          </h2>
          <ProductGrid products={latest.items.slice(0, 8)} />
        </section>
      )}
    </>
  );
}
