import { PageIntro } from '@/components/layout/PageIntro';

export const revalidate = 60;

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <PageIntro eyebrow="Product" title={decodeURIComponent(slug)}>
      <p>Gallery, size and colour picker, size guide and add-to-cart go here.</p>
    </PageIntro>
  );
}
