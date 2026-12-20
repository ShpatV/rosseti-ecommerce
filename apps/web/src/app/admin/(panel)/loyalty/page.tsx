import { AdminHeader } from '@/components/admin/AdminHeader';
import { LoyaltyList } from '@/components/admin/LoyaltyList';

export default function AdminLoyaltyPage() {
  return (
    <>
      <AdminHeader title="Loyalty" />
      <LoyaltyList />
    </>
  );
}
