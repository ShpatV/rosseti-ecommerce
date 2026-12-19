import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { getCategories, listProducts, type CategoryNode } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';

type Params = Promise<{ category: string }>;

const findName = (nodes: CategoryNode[], slug: string): string | undefined => {
  for (const n of nodes) {
    if (n.slug === slug) return n.name;
    const child = findName(n.children, slug);
    if (child) return child;
  }
};

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { category } = await params;
  const name = findName(await getCategories(), category) ?? category;
  return { title: name, alternates: { canonical: `/shop/${category}` } };
}

export default async function CategoryPage(props: {
  params: Params;
  searchParams: Promise<RawSearchParams>;
}) {
  const { category } = await props.params;
  const filters = parseCatalogFilters(toURLSearchParams(await props.searchParams));
  const [data, categories] = await Promise.all([listProducts(filters, category), getCategories()]);
  return (
    <div className="container">
      <PageIntro eyebrow="Shop" title={findName(categories, category) ?? category} />
      <CatalogView data={data} filters={filters} basePath={`/shop/${category}`} />
    </div>
  );
}
