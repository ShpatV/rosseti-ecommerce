import { PageIntro } from '@/components/layout/PageIntro';
import { LoyaltyList } from '@/components/admin/LoyaltyList';

export default function AdminLoyaltyPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Loyalty" />
      <LoyaltyList />
    </>
  );
}
