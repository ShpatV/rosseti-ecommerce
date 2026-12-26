import { AdminHeader } from '@/components/admin/AdminHeader';
import { ProductEditor } from '@/components/admin/ProductEditor';

export default async function AdminEditProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <>
      <AdminHeader back={{ href: '/admin/products', label: 'All products' }} title="Edit product" />
      <ProductEditor id={id} />
    </>
  );
}
