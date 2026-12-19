import { PageIntro } from '@/components/layout/PageIntro';

export default async function CategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  return <PageIntro eyebrow="Category" title={decodeURIComponent(category)} />;
}
