import { PageIntro } from '@/components/layout/PageIntro';
import { SalesReport } from '@/components/admin/SalesReport';

export default function AdminAnalyticsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Sales reports" />
      <SalesReport initial="30d" />
    </>
  );
}
