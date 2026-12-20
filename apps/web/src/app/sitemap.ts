import type { MetadataRoute } from 'next';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { emptyFilters } from '@/lib/filters';
import { buildSitemap } from '@/lib/seo';
import { listInfoPages } from '@/lib/pages';

/** Regenerated at most hourly; product pages change rarely. */
export const revalidate = 3600;

async function allProducts() {
  const slugs: { slug: string; image: string | null }[] = [];
  for (let page = 1; page <= 200; page++) {
    const list = await listProducts({ ...emptyFilters, page }).catch(() => null);
    if (!list) break;
    slugs.push(...list.items.map((p) => ({ slug: p.slug, image: p.imageUrl })));
    if (page >= list.totalPages) break;
  }
  return slugs;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, pages] = await Promise.all([
    allProducts(),
    getCategoriesSafe(),
    listInfoPages('en'),
  ]);
  return buildSitemap(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000', {
    products,
    categories,
    pages: pages.map((p) => p.slug),
  });
}
