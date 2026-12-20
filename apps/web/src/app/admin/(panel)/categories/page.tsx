import { AdminHeader } from '@/components/admin/AdminHeader';
import { CategoryManager } from '@/components/admin/CategoryManager';

export default function AdminCategoriesPage() {
  return (
    <>
      <AdminHeader title="Categories" />
      <CategoryManager />
    </>
  );
}
