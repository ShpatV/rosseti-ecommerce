import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { format, getDictionary } from '@/i18n/dictionaries';
import { isLocale } from '@/i18n/config';
import { alternatesFor, localizePath } from '@/i18n/paths';
import { getCategories, listProducts, type CategoryNode } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';
import { breadcrumbJsonLd, isFilteredListing, siteUrl } from '@/lib/structured-data';
import { JsonLd } from '@/components/seo/JsonLd';

type Params = Promise<{ locale: string; category: string }>;

const findNode = (nodes: CategoryNode[], slug: string): CategoryNode | undefined => {
  for (const n of nodes) {
    if (n.slug === slug) return n;
    const child = findNode(n.children, slug);
    if (child) return child;
  }
};

export async function generateMetadata(props: {
  params: Params;
  searchParams: Promise<RawSearchParams>;
}): Promise<Metadata> {
  const { locale, category } = await props.params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const node = findNode(await getCategories(locale), category);
  const name = node?.name ?? category;
  const description = format(t.seo.categoryDescription, { name });
  return {
    title: name,
    description,
    alternates: alternatesFor(`/shop/${category}`, locale),
    openGraph: {
      title: name,
      description,
      images: node?.imageUrl ? [{ url: node.imageUrl, alt: name }] : undefined,
    },
    robots: isFilteredListing(await props.searchParams)
      ? { index: false, follow: true }
      : undefined,
  };
}

export default async function CategoryPage(props: {
  params: Params;
  searchParams: Promise<RawSearchParams>;
}) {
  const { locale, category } = await props.params;
  if (!isLocale(locale)) notFound();
  const filters = parseCatalogFilters(toURLSearchParams(await props.searchParams));
  const [data, categories] = await Promise.all([
    listProducts(filters, locale, category),
    getCategories(locale),
  ]);
  const t = getDictionary(locale);
  const name = findNode(categories, category)?.name ?? category;
  const crumbs = [
    { name: t.seo.home, path: localizePath('/', locale) },
    { name: t.catalog.shop, path: localizePath('/shop', locale) },
    { name, path: localizePath(`/shop/${category}`, locale) },
  ];
  return (
    <div className="container">
      <PageIntro eyebrow={t.catalog.shop} title={name} />
      <JsonLd data={breadcrumbJsonLd(siteUrl(), crumbs)} />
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
