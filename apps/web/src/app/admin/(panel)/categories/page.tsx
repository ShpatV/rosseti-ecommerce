import { PageIntro } from '@/components/layout/PageIntro';
import { CategoryManager } from '@/components/admin/CategoryManager';

export default function AdminCategoriesPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Categories" />
      <CategoryManager />
    </>
  );
}
