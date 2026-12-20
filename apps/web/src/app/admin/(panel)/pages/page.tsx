import { PageIntro } from '@/components/layout/PageIntro';
import { PagesList } from '@/components/admin/PagesList';

export default function AdminPagesPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Pages">
        <p>About, delivery, returns, size guide and legal pages, in English and Albanian.</p>
      </PageIntro>
      <PagesList />
    </>
  );
}
