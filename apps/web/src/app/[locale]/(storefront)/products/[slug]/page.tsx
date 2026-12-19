import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import Link from 'next/link';
import { ApiError } from '@/lib/api';
import { getProduct } from '@/lib/catalog';
import { formatPrice } from '@/lib/money';
import { AddToBag } from '@/components/product/AddToBag';
import { ProductGallery } from '@/components/product/ProductGallery';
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
        <h1 className={styles.title}>{p.name}</h1>
        <p className={styles.price}>{formatPrice(p.priceCents)}</p>
        <AddToBag product={p} />
        {p.description && <p className={styles.description}>{p.description}</p>}
        <p className="eyebrow">{t.product.delivery}</p>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
      />
    </div>
  );
}
