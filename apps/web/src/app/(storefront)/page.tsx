import { Hero } from '@/components/home/Hero';
import { CategoryTiles } from '@/components/home/CategoryTiles';
import { ProductRail } from '@/components/home/ProductRail';
import { PromoStrip } from '@/components/home/PromoStrip';
import { getBanners } from '@/lib/banners';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { emptyFilters } from '@/lib/filters';

// Rendered per request; banner, category and product data are cached for 60s.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [heroes, promos, categories, latest] = await Promise.all([
    getBanners('HERO'),
    getBanners('PROMO'),
    getCategoriesSafe(),
    listProducts(emptyFilters).catch(() => null),
  ]);
  return (
    <>
      <Hero banners={heroes} />
      <ProductRail
        title="New in"
        href="/shop?sort=newest"
        products={latest?.items.slice(0, 8) ?? []}
      />
      <CategoryTiles categories={categories} />
      <PromoStrip banner={promos[0]} />
    </>
  );
}
