import { PageIntro } from '@/components/layout/PageIntro';
import { ProductList } from '@/components/admin/ProductList';

export default function AdminProductsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Products" />
      <ProductList />
    </>
  );
}
