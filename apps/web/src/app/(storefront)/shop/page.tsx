import { PageIntro } from '@/components/layout/PageIntro';
import { parseCatalogFilters } from '@/lib/filters';

type Search = Promise<Record<string, string | string[] | undefined>>;

function toParams(sp: Awaited<Search>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    for (const value of Array.isArray(v) ? v : v ? [v] : []) p.append(k, value);
  }
  return p;
}

export default async function ShopPage({ searchParams }: { searchParams: Search }) {
  const filters = parseCatalogFilters(toParams(await searchParams));
  return (
    <PageIntro eyebrow="Shop" title="All products">
      {/* Filters (size, color, price, sort, search) are driven by the URL. */}
      <pre className="eyebrow">{JSON.stringify(filters)}</pre>
    </PageIntro>
  );
}
