import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { format, getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { alternatesFor, localizePath } from '@/i18n/paths';
import { getCategoriesSafe, listProducts } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = await localeFrom(params);
  return { title: getDictionary(locale).catalog.shop, alternates: alternatesFor('/shop', locale) };
}

export default async function ShopPage(props: {
  params: LocaleParams;
  searchParams: Promise<RawSearchParams>;
}) {
  const locale = await localeFrom(props.params);
  const t = getDictionary(locale);
  const filters = parseCatalogFilters(toURLSearchParams(await props.searchParams));
  const [data, categories] = await Promise.all([listProducts(filters), getCategoriesSafe()]);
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
