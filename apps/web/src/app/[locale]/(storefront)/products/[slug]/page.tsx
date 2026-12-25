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
import { PickedForYou } from '@/components/product/PickedForYou';
import { ProductViewBeacon } from '@/components/product/ProductViewBeacon';
import { RecentlyViewed } from '@/components/product/SavedProducts';
import { WishlistButton } from '@/components/product/WishlistButton';
import { StickyBuyBar } from '@/components/product/StickyBuyBar';
import grid from '@/components/catalog/ProductGrid.module.css';
import { isLocale, type Locale } from '@/i18n/config';
import { getDictionary, format } from '@/i18n/dictionaries';
import { alternatesFor, localizePath } from '@/i18n/paths';
import { JsonLd } from '@/components/seo/JsonLd';
import { breadcrumbJsonLd, productJsonLd, siteUrl } from '@/lib/structured-data';
import styles from './page.module.css';

type Params = Promise<{ locale: string; slug: string }>;

// One API call per request, shared by metadata and the page.
const load = cache(async (slug: string, locale: Locale) => {
  try {
    return await getProduct(slug, locale);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const p = await load(slug, locale);
  const t = getDictionary(locale);
  const description =
    p.description ?? format(t.seo.categoryDescription, { name: p.category?.name ?? p.name });
  return {
    title: p.name,
    description,
    alternates: alternatesFor(`/products/${p.slug}`, locale),
    openGraph: {
      title: p.name,
      description,
      images: p.images.slice(0, 1).map((i) => ({ url: i.url, alt: i.alt || p.name })),
    },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const p = await load(slug, locale);
  const [related, sizeGuide] = await Promise.all([
    getRelated(p.slug, locale),
    getInfoPage('size-guide', locale).catch(() => null),
  ]);
  const inStock = p.variants.some((v) => v.available);

  // Structured data so Google shows price, availability and the category trail.
  const site = siteUrl();
  const url = `${site.replace(/\/$/, '')}${localizePath(`/products/${p.slug}`, locale)}`;
  const crumbs = [
    { name: t.seo.home, path: localizePath('/', locale) },
    ...(p.category
      ? [{ name: p.category.name, path: localizePath(`/shop/${p.category.slug}`, locale) }]
      : []),
    { name: p.name, path: localizePath(`/products/${p.slug}`, locale) },
  ];

  return (
    <>
      <div className={`container ${styles.layout}`} data-thumbs={p.images.length > 1 || undefined}>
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
        <JsonLd data={[productJsonLd(p, { siteUrl: site, url }), breadcrumbJsonLd(site, crumbs)]} />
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
                    colors: r.colors,
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
      <PickedForYou current={p.slug} exclude={related.map((r) => r.slug)} />
      <ProductViewBeacon slug={p.slug} />
      <div className="container">
        <RecentlyViewed current={p.slug} />
      </div>
      {inStock && <StickyBuyBar targetId="buy" name={p.name} priceCents={p.priceCents} />}
    </>
  );
}
