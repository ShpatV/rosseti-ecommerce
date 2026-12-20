import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { format, getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { alternatesFor, localizePath } from '@/i18n/paths';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';
import { isFilteredListing } from '@/lib/structured-data';

export async function generateMetadata(props: {
  params: LocaleParams;
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const locale = await localeFrom(props.params);
  const t = getDictionary(locale);
  return {
    title: t.catalog.shop,
    description: t.seo.shopDescription,
    alternates: alternatesFor('/shop', locale),
    // Searches and filter combinations are thin duplicates of the listing.
    robots: isFilteredListing(await props.searchParams)
      ? { index: false, follow: true }
      : undefined,
  };
}

export default async function ShopPage(props: {
  params: LocaleParams;
  searchParams: Promise<RawSearchParams>;
}) {
  const locale = await localeFrom(props.params);
  const t = getDictionary(locale);
  const filters = parseCatalogFilters(toURLSearchParams(await props.searchParams));
  const [data, categories] = await Promise.all([
    listProducts(filters, locale),
    getCategoriesSafe(locale),
  ]);
  return (
    <div className="container">
      <PageIntro
        eyebrow={t.catalog.shop}
        title={filters.q ? format(t.catalog.resultsFor, { q: filters.q }) : t.nav.allProducts}
      />
      <CatalogView
        data={data}
        filters={filters}
        basePath={localizePath('/shop', locale)}
        locale={locale}
        categories={filters.q ? categories : []}
        navCategories={categories}
      />
    </div>
  );
}
