import { PageIntro } from '@/components/layout/PageIntro';
import { ProductEditor } from '@/components/admin/ProductEditor';

export default function AdminNewProductPage() {
  return (
    <>
      <PageIntro eyebrow="Products" title="New product" />
      <ProductEditor />
    </>
  );
}
