import type { MetadataRoute } from 'next';
import { alternatesFor } from '@/i18n/paths';
import { defaultLocale } from '@/i18n/config';

interface CategoryRef {
  slug: string;
  children: CategoryRef[];
}

const flatten = (cats: CategoryRef[]): string[] =>
  cats.flatMap((c) => [c.slug, ...flatten(c.children)]);

/**
 * One entry per page at its English (clean) address, with hreflang alternates
 * for Albanian, so search engines index each language once.
 */
export function buildSitemap(
  siteUrl: string,
  data: { products: string[]; categories: CategoryRef[]; pages?: string[] },
): MetadataRoute.Sitemap {
  const base = siteUrl.replace(/\/$/, '');
  const abs = (path: string) => `${base}${path}`;
  const paths = [
    '/',
    '/shop',
    ...flatten(data.categories).map((s) => `/shop/${encodeURIComponent(s)}`),
    ...data.products.map((s) => `/products/${encodeURIComponent(s)}`),
    ...(data.pages ?? []).map((s) => `/pages/${encodeURIComponent(s)}`),
  ];
  return paths.map((path) => {
    const { canonical, languages } = alternatesFor(path, defaultLocale);
    return {
      url: abs(canonical),
      changeFrequency: path.startsWith('/pages/')
        ? 'monthly'
        : path.startsWith('/products/')
          ? 'weekly'
          : 'daily',
      alternates: {
        languages: Object.fromEntries(Object.entries(languages).map(([k, v]) => [k, abs(v)])),
      },
    };
  });
}

const PRIVATE = ['/admin', '/account', '/cart', '/checkout', '/login'];

export function buildRobots(siteUrl: string): MetadataRoute.Robots {
  const base = siteUrl.replace(/\/$/, '');
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: [...PRIVATE, ...PRIVATE.filter((p) => p !== '/admin').map((p) => `/sq${p}`)],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
