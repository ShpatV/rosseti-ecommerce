import { AdminHeader } from '@/components/admin/AdminHeader';
import { InterestReport } from '@/components/admin/InterestReport';

export default function AdminInterestPage() {
  return (
    <>
      <AdminHeader title="Most viewed" />
      <InterestReport />
    </>
  );
}
