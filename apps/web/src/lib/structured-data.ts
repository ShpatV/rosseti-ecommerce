import type { ProductDetail } from './catalog';
import type { PublicShopProfile } from './shop';
import type { RawSearchParams } from './search-params';
import { localizePath } from '@/i18n/paths';
import type { Locale } from '@/i18n/config';

/** schema.org JSON-LD for rich results (price, availability, breadcrumbs, store, search box). */
const CONTEXT = 'https://schema.org';
const BRAND = 'Rosseti';

export const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export function absoluteUrl(site: string, pathOrUrl: string): string {
  if (/^https?:\/\//.test(pathOrUrl)) return pathOrUrl;
  return `${site.replace(/\/$/, '')}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

const euros = (cents: number) => (cents / 100).toFixed(2);

export function productJsonLd(p: ProductDetail, opts: { siteUrl: string; url: string }) {
  const prices = p.variants.length ? p.variants.map((v) => v.priceCents) : [p.priceCents];
  const colors = [...new Set(p.variants.map((v) => v.color))];
  const inStock = p.variants.some((v) => v.available);
  return {
    '@context': CONTEXT,
    '@type': 'Product',
    name: p.name,
    description: p.description ?? undefined,
    sku: p.variants[0]?.sku,
    brand: { '@type': 'Brand', name: BRAND },
    category: p.category?.name,
    color: colors.length ? colors.join(', ') : undefined,
    image: p.images.map((i) => absoluteUrl(opts.siteUrl, i.url)),
    url: opts.url,
    aggregateRating: p.rating
      ? {
          '@type': 'AggregateRating',
          ratingValue: p.rating.average,
          reviewCount: p.rating.count,
        }
      : undefined,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'EUR',
      lowPrice: euros(Math.min(...prices)),
      highPrice: euros(Math.max(...prices)),
      offerCount: Math.max(p.variants.length, 1),
      availability: `${CONTEXT}/${inStock ? 'InStock' : 'OutOfStock'}`,
      itemCondition: `${CONTEXT}/NewCondition`,
      url: opts.url,
      priceValidUntil: p.saleEndsAt ? p.saleEndsAt.slice(0, 10) : undefined,
      seller: { '@type': 'Organization', name: BRAND },
    },
  };
}

export function breadcrumbJsonLd(site: string, items: { name: string; path: string }[]) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: absoluteUrl(site, item.path),
    })),
  };
}

export function storeJsonLd(site: string, shop: PublicShopProfile | null) {
  const sameAs = [shop?.instagram, shop?.facebook].filter((u): u is string => !!u);
  return {
    '@context': CONTEXT,
    '@type': 'ClothingStore',
    name: shop?.name || BRAND,
    url: absoluteUrl(site, '/'),
    logo: absoluteUrl(site, '/icon.svg'),
    image: absoluteUrl(site, '/images/campaign/store-front.webp'),
    telephone: shop?.phone ?? undefined,
    email: shop?.email ?? undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: shop?.address ?? undefined,
      addressLocality: shop?.city || 'Prishtina',
      addressCountry: 'XK',
    },
    sameAs: sameAs.length ? sameAs : undefined,
    currenciesAccepted: 'EUR',
    paymentAccepted: 'Cash, Credit Card',
  };
}

export function websiteJsonLd(site: string, locale: Locale) {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    name: BRAND,
    url: absoluteUrl(site, localizePath('/', locale)),
    inLanguage: locale,
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: absoluteUrl(site, `${localizePath('/shop', locale)}?q={search_term_string}`),
      },
      'query-input': 'required name=search_term_string',
    },
  };
}

/** JSON for a <script> tag: "<" is escaped so data can never close the tag. */
export const serializeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');

/** The plain Sale page (/shop?sale=true, any page number): a listing worth finding on Google. */
export const isSalePage = (sp: RawSearchParams) => {
  const { sale, ...rest } = sp;
  return sale === 'true' && !isFilteredListing(rest);
};

/**
 * Search results and filtered/sorted listings are near-duplicates of the plain
 * listing: keep them out of the index (links are still followed). Pagination
 * stays indexable.
 */
export function isFilteredListing(sp: RawSearchParams): boolean {
  return Object.entries(sp).some(([k, v]) => k !== 'page' && v !== undefined && v !== '');
}
