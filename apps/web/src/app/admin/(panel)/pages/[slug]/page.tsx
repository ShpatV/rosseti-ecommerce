import { AdminHeader } from '@/components/admin/AdminHeader';
import { PageEditor } from '@/components/admin/PageEditor';

export default async function AdminPageEditPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return (
    <>
      <AdminHeader back={{ href: '/admin/pages', label: 'All pages' }} title="Edit page" />
      <PageEditor slug={slug} />
    </>
  );
}
