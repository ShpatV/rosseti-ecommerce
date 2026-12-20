import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { getProduct, getRelated } from '@/lib/catalog';
import { getInfoPage } from '@/lib/pages';
import { formatPrice } from '@/lib/money';
import { AddToBag } from '@/components/product/AddToBag';
import { ProductGallery } from '@/components/product/ProductGallery';
import { ProductDetails } from '@/components/product/ProductDetails';
import { ProductCard } from '@/components/product/ProductCard';
import { RecentlyViewed } from '@/components/product/SavedProducts';
import { WishlistButton } from '@/components/product/WishlistButton';
import { StickyBuyBar } from '@/components/product/StickyBuyBar';
import grid from '@/components/catalog/ProductGrid.module.css';
import { isLocale } from '@/i18n/config';
import { getDictionary, format } from '@/i18n/dictionaries';
import { alternatesFor, localizePath } from '@/i18n/paths';
import styles from './page.module.css';

type Params = Promise<{ locale: string; slug: string }>;

// One API call per request, shared by metadata and the page.
const load = cache(async (slug: string) => {
  try {
    return await getProduct(slug);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const p = await load(slug);
  return {
    title: p.name,
    description: p.description ?? undefined,
    alternates: alternatesFor(`/products/${p.slug}`, locale),
    openGraph: { title: p.name, images: p.images.slice(0, 1).map((i) => i.url) },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const p = await load(slug);
  const [related, sizeGuide] = await Promise.all([
    getRelated(p.slug),
    getInfoPage('size-guide', locale).catch(() => null),
  ]);
  const inStock = p.variants.some((v) => v.available);

  // Structured data so Google shows price and availability in results.
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    image: p.images.map((i) => i.url),
    description: p.description ?? undefined,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'EUR',
      price: (p.priceCents / 100).toFixed(2),
      availability: `https://schema.org/${inStock ? 'InStock' : 'OutOfStock'}`,
    },
  };

  return (
    <>
      <div className={`container ${styles.layout}`}>
        <ProductGallery
          images={p.images}
          name={p.name}
          label={format(t.product.images, { name: p.name })}
        />
        <div className={styles.info}>
          {p.category && (
            <Link href={localizePath(`/shop/${p.category.slug}`, locale)} className="eyebrow">
              {p.category.name}
            </Link>
          )}
          <div className={styles.titleRow}>
            <h1 className={styles.title}>{p.name}</h1>
            <WishlistButton slug={p.slug} name={p.name} />
          </div>
          <p className={styles.price}>{formatPrice(p.priceCents)}</p>
          <div id="buy">
            <AddToBag product={p} />
          </div>
          <p className="eyebrow">{t.product.delivery}</p>
          <ProductDetails
            description={p.description}
            details={p.details}
            sizeGuide={sizeGuide?.body ?? null}
            locale={locale}
          />
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      </div>
      {related.length > 0 && (
        <section className={`container ${styles.more}`} aria-labelledby="also-like">
          <h2 id="also-like" className={styles.moreTitle}>
            {t.product.youMayAlsoLike}
          </h2>
          <ul className={grid.grid}>
            {related.map((r) => (
              <li key={r.id}>
                <ProductCard
                  locale={locale}
                  product={{
                    slug: r.slug,
                    name: r.name,
                    priceCents: r.priceCents,
                    imageUrl: r.imageUrl ?? '/placeholder.svg',
                    hoverImageUrl: r.hoverImageUrl ?? undefined,
                    inStock: r.inStock,
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="container">
        <RecentlyViewed current={p.slug} />
      </div>
      {inStock && <StickyBuyBar targetId="buy" name={p.name} priceCents={p.priceCents} />}
    </>
  );
}
