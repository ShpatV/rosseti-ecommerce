import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { getDictionary } from '@/i18n/dictionaries';
import { isLocale } from '@/i18n/config';
import { alternatesFor, localizePath } from '@/i18n/paths';
import { getCategories, listProducts, type CategoryNode } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';

type Params = Promise<{ locale: string; category: string }>;

const findName = (nodes: CategoryNode[], slug: string): string | undefined => {
  for (const n of nodes) {
    if (n.slug === slug) return n.name;
    const child = findName(n.children, slug);
    if (child) return child;
  }
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, category } = await params;
  if (!isLocale(locale)) notFound();
  const name = findName(await getCategories(), category) ?? category;
  return { title: name, alternates: alternatesFor(`/shop/${category}`, locale) };
}

export default async function CategoryPage(props: {
  params: Params;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale, category } = await props.params;
  if (!isLocale(locale)) notFound();
  const filters = parseCatalogFilters(toURLSearchParams(await props.searchParams));
  const [data, categories] = await Promise.all([listProducts(filters, category), getCategories()]);
  return (
    <div className="container">
      <PageIntro
        eyebrow={getDictionary(locale).catalog.shop}
        title={findName(categories, category) ?? category}
      />
      <CatalogView
        data={data}
        filters={filters}
        basePath={localizePath(`/shop/${category}`, locale)}
        locale={locale}
        navCategories={categories}
        activeCategory={category}
      />
    </div>
  );
}
