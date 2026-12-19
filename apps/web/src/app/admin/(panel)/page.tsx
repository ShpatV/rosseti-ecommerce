import { PageIntro } from '@/components/layout/PageIntro';
import { Dashboard } from '@/components/admin/Dashboard';

export default function AdminDashboardPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Dashboard" />
      <Dashboard />
    </>
  );
}
