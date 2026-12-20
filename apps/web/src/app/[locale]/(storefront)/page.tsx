import { Hero } from '@/components/home/Hero';
import { CategoryTiles } from '@/components/home/CategoryTiles';
import { CategoryMarquee } from '@/components/home/CategoryMarquee';
import { ProductRail } from '@/components/home/ProductRail';
import { PromoStrip } from '@/components/home/PromoStrip';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { getBanners } from '@/lib/banners';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { emptyFilters } from '@/lib/filters';

// Rendered per request; banner, category and product data are cached for 60s.
export const dynamic = 'force-dynamic';

export default async function HomePage({ params }: { params: LocaleParams }) {
  const locale = await localeFrom(params);
  const t = getDictionary(locale);
  const [heroes, promos, categories, latest] = await Promise.all([
    getBanners('HERO'),
    getBanners('PROMO'),
    getCategoriesSafe(),
    listProducts(emptyFilters).catch(() => null),
  ]);
  return (
    <>
      <Hero banners={heroes} locale={locale} />
      <CategoryMarquee categories={categories} />
      <ProductRail
        title={t.nav.newIn}
        href="/shop?sort=newest"
        products={latest?.items.slice(0, 8) ?? []}
        locale={locale}
      />
      <CategoryTiles categories={categories} locale={locale} />
      <PromoStrip banner={promos[0]} locale={locale} />
    </>
  );
}
