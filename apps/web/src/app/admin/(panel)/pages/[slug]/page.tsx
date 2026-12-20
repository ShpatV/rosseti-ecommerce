import Link from 'next/link';
import { PageIntro } from '@/components/layout/PageIntro';
import { PageEditor } from '@/components/admin/PageEditor';

export default async function AdminPageEditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <PageIntro eyebrow="Admin · Pages" title="Edit page">
        <p>
          <Link href="/admin/pages">← All pages</Link>
        </p>
      </PageIntro>
      <PageEditor slug={slug} />
    </>
  );
}
