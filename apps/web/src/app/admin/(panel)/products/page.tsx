import { AdminHeader } from '@/components/admin/AdminHeader';
import { ProductList } from '@/components/admin/ProductList';

export default function AdminProductsPage() {
  return (
    <>
      <AdminHeader title="Products" />
      <ProductList />
    </>
  );
}
