import { AdminHeader } from '@/components/admin/AdminHeader';
import { PromotionManager } from '@/components/admin/PromotionManager';

export default function AdminPromotionsPage() {
  return (
    <>
      <AdminHeader title="Discount codes" />
      <PromotionManager />
    </>
  );
}
