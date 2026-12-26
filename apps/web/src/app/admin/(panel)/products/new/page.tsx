import { AdminHeader } from '@/components/admin/AdminHeader';
import { ProductEditor } from '@/components/admin/ProductEditor';

export default function AdminNewProductPage() {
  return (
    <>
      <AdminHeader back={{ href: '/admin/products', label: 'All products' }} title="New product" />
      <ProductEditor />
    </>
  );
}
