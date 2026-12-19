import { PageIntro } from '@/components/layout/PageIntro';
import { PromotionManager } from '@/components/admin/PromotionManager';

export default function AdminPromotionsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Discount codes" />
      <PromotionManager />
    </>
  );
}
