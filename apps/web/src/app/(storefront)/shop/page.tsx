import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { CatalogView } from '@/components/catalog/CatalogView';
import { listProducts } from '@/lib/catalog';
import { parseCatalogFilters } from '@/lib/filters';
import { toURLSearchParams, type RawSearchParams } from '@/lib/search-params';

export const metadata: Metadata = { title: 'Shop', alternates: { canonical: '/shop' } };

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = parseCatalogFilters(toURLSearchParams(await searchParams));
  const data = await listProducts(filters);
  return (
    <div className="container">
      <PageIntro eyebrow="Shop" title={filters.q ? `Results for “${filters.q}”` : 'All products'} />
      <CatalogView data={data} filters={filters} basePath="/shop" />
    </div>
  );
}
