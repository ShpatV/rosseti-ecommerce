import Link from 'next/link';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { PageEditor } from '@/components/admin/PageEditor';

export default async function AdminPageEditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <AdminHeader eyebrow="Pages" title="Edit page">
        <p>
          <Link href="/admin/pages">← All pages</Link>
        </p>
      </AdminHeader>
      <PageEditor slug={slug} />
    </>
  );
}
