import { PageIntro } from '@/components/layout/PageIntro';
import { OrderList } from '@/components/admin/OrderList';

export default function AdminOrdersPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Orders" />
      <OrderList />
    </>
  );
}
