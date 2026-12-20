import { AdminHeader } from '@/components/admin/AdminHeader';
import { SalesReport } from '@/components/admin/SalesReport';

export default function AdminAnalyticsPage() {
  return (
    <>
      <AdminHeader title="Sales reports" />
      <SalesReport initial="30d" />
    </>
  );
}
