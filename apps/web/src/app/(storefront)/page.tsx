import Link from 'next/link';
import { ProductCard } from '@/components/product/ProductCard';

// Product pages are cached and revalidated (ISR) so Instagram drops hit the CDN, not the API.
export const revalidate = 60;

const featured = Array.from({ length: 4 }, (_, i) => ({
  slug: `sample-${i + 1}`,
  name: `New piece ${i + 1}`,
  priceCents: 2490 + i * 500,
  imageUrl: '/placeholder.svg',
  inStock: i !== 3,
}));

export default function HomePage() {
  return (
    <>
      <section style={{ padding: 'var(--space-16) 0' }}>
        <p className="eyebrow">New collection</p>
        <h1 style={{ fontSize: 'var(--text-2xl)', margin: 'var(--space-2) 0 var(--space-6)' }}>
          Rosseti
        </h1>
        <Link href="/shop">Shop the drop</Link>
      </section>
      <section aria-labelledby="featured">
        <h2 id="featured" className="eyebrow">
          Featured
        </h2>
        <div
          style={{
            display: 'grid',
            gap: 'var(--space-4)',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
          }}
        >
          {featured.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      </section>
    </>
  );
}
