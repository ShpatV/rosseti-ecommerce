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
  data: {
    products: (string | { slug: string; image?: string | null })[];
    categories: CategoryRef[];
    pages?: string[];
    /** The custom-made section is open. */
    custom?: boolean;
  },
): MetadataRoute.Sitemap {
  const base = siteUrl.replace(/\/$/, '');
  const abs = (path: string) => (/^https?:\/\//.test(path) ? path : `${base}${path}`);
  const products = data.products.map((p) => (typeof p === 'string' ? { slug: p } : p));
  const images = new Map(
    products.flatMap((p) =>
      'image' in p && p.image ? [[`/products/${encodeURIComponent(p.slug)}`, p.image]] : [],
    ),
  );
  const paths = [
    '/',
    '/shop',
    ...flatten(data.categories).map((s) => `/shop/${encodeURIComponent(s)}`),
    ...(data.custom ? ['/custom'] : []),
    ...products.map((p) => `/products/${encodeURIComponent(p.slug)}`),
    ...(data.pages ?? []).map((s) => `/pages/${encodeURIComponent(s)}`),
  ];
  return paths.map((path) => {
    const { canonical, languages } = alternatesFor(path, defaultLocale);
    const image = images.get(path);
    return {
      ...(image ? { images: [abs(image)] } : {}),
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

const PRIVATE = ['/admin', '/account', '/cart', '/checkout', '/login', '/custom/request'];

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
