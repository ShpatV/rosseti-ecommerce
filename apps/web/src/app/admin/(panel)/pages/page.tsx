import { AdminHeader } from '@/components/admin/AdminHeader';
import { PagesList } from '@/components/admin/PagesList';

export default function AdminPagesPage() {
  return (
    <>
      <AdminHeader title="Pages">
        <p>About, delivery, returns, size guide and legal pages, in English and Albanian.</p>
      </AdminHeader>
      <PagesList />
    </>
  );
}
