import { Fragment } from 'react';
import { Hero } from '@/components/home/Hero';
import { CategoryTiles } from '@/components/home/CategoryTiles';
import { CategoryIndex } from '@/components/home/CategoryIndex';
import { CustomBand } from '@/components/custom/CustomBand';
import { ProductRail } from '@/components/home/ProductRail';
import { PickedForYou } from '@/components/product/PickedForYou';
import { FeaturedCategory } from '@/components/home/FeaturedCategory';
import { PromoStrip } from '@/components/home/PromoStrip';
import { ServiceStrip } from '@/components/home/ServiceStrip';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { getBanners } from '@/lib/banners';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { getCustomOptionsSafe } from '@/lib/custom-made';
import { deliveryOptionsSafe } from '@/lib/delivery';
import { emptyFilters } from '@/lib/filters';
import { getHomeLayout, type SectionKey } from '@/lib/home';
import { listInfoPages } from '@/lib/pages';
import { getShopProfileSafe } from '@/lib/shop';
import { siteUrl, storeJsonLd, websiteJsonLd } from '@/lib/structured-data';
import { JsonLd } from '@/components/seo/JsonLd';

// Rendered per request; layout, banner, category and product data are cached for 60s.
export const dynamic = 'force-dynamic';

export default async function HomePage({ params }: { params: LocaleParams }) {
  const locale = await localeFrom(params);
  const t = getDictionary(locale);
  const [layout, heroes, promos, categories, latest, shop, custom, services, pages] =
    await Promise.all([
      getHomeLayout(locale),
      getBanners('HERO', locale),
      getBanners('PROMO', locale),
      getCategoriesSafe(locale),
      listProducts(emptyFilters, locale).catch(() => null),
      getShopProfileSafe(),
      getCustomOptionsSafe(locale),
      deliveryOptionsSafe(),
      listInfoPages(locale),
    ]);
  const first = categories[0];
  const featured =
    first && layout.some((s) => s.key === 'FEATURED')
      ? await listProducts(emptyFilters, locale, first.slug).catch(() => null)
      : null;

  // Sections in the order and with the headings chosen in Admin > Homepage.
  const render: Record<SectionKey, (title: string | null, first: boolean) => React.ReactNode> = {
    HERO: (_title, first) => <Hero banners={heroes} locale={locale} lead={first} />,
    CATEGORY_RIBBON: () => (
      <CategoryIndex categories={categories} locale={locale} custom={!!custom} />
    ),
    SERVICES: () => <ServiceStrip options={services} pages={pages} shop={shop} locale={locale} />,
    NEW_IN: (title) => (
      <ProductRail
        title={title ?? t.nav.newIn}
        href="/shop?sort=newest"
        products={latest?.items.slice(0, 8) ?? []}
        locale={locale}
      />
    ),
    CATEGORY_TILES: (title) => (
      <CategoryTiles
        categories={categories}
        locale={locale}
        title={title}
        facets={latest?.facets}
      />
    ),
    FEATURED: (title) =>
      first &&
      featured && (
        <FeaturedCategory
          category={first}
          title={title}
          products={featured.items}
          fromCents={featured.facets.priceCents.min}
          locale={locale}
        />
      ),
    PROMO: () => <PromoStrip banner={promos[0]} locale={locale} shop={shop} />,
  };

  // Right after the new arrivals; at the end when those are hidden.
  const hasNewIn = layout.some((s) => s.key === 'NEW_IN');
  // After the featured category, else after the category tiles; at the end when both are hidden.
  const band = custom && <CustomBand options={custom} locale={locale} />;
  const bandAfter = (['FEATURED', 'CATEGORY_TILES'] as const).find((key) =>
    layout.some((s) => s.key === key),
  );

  return (
    <>
      {/* The hero carries the page's h1; keep one for assistive tech when it is hidden. */}
      {!layout.some((s) => s.key === 'HERO') && <h1 className="visually-hidden">{t.meta.title}</h1>}
      {layout.map((s, i) => (
        <Fragment key={s.key}>
          {render[s.key](s.title, i === 0)}
          {s.key === 'NEW_IN' && <PickedForYou />}
          {s.key === bandAfter && band}
        </Fragment>
      ))}
      {!hasNewIn && <PickedForYou />}
      {!bandAfter && band}
      <JsonLd data={[storeJsonLd(siteUrl(), shop), websiteJsonLd(siteUrl(), locale)]} />
    </>
  );
}
