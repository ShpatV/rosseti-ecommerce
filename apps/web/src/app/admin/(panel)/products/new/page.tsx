import { AdminHeader } from '@/components/admin/AdminHeader';
import { ProductEditor } from '@/components/admin/ProductEditor';

export default function AdminNewProductPage() {
  return (
    <>
      <AdminHeader eyebrow="Products" title="New product" />
      <ProductEditor />
    </>
  );
}
