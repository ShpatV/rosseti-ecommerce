import { AdminHeader } from '@/components/admin/AdminHeader';
import { CategorySale } from '@/components/admin/CategorySale';
import { PromotionManager } from '@/components/admin/PromotionManager';

export default function AdminPromotionsPage() {
  return (
    <>
      <AdminHeader title="Sales and discount codes" />
      <CategorySale />
      <PromotionManager />
    </>
  );
}
