import type { MetadataRoute } from 'next';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { emptyFilters } from '@/lib/filters';
import { buildSitemap } from '@/lib/seo';
import { getCustomOptionsSafe } from '@/lib/custom-made';
import { listInfoPages } from '@/lib/pages';

// Built per request, never at build time (the API is not running during
// `next build`, which baked in an empty sitemap). The catalog calls below are
// cached for 60s, so crawlers cost little.
export const dynamic = 'force-dynamic';

async function allProducts() {
  const slugs: { slug: string; image: string | null }[] = [];
  for (let page = 1; page <= 200; page++) {
    const list = await listProducts({ ...emptyFilters, page }, 'en').catch(() => null);
    if (!list) break;
    slugs.push(...list.items.map((p) => ({ slug: p.slug, image: p.imageUrl })));
    if (page >= list.totalPages) break;
  }
  return slugs;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, pages, custom] = await Promise.all([
    allProducts(),
    getCategoriesSafe('en'),
    listInfoPages('en'),
    getCustomOptionsSafe('en'),
  ]);
  return buildSitemap(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000', {
    products,
    categories,
    pages: pages.map((p) => p.slug),
    custom: !!custom,
  });
}
