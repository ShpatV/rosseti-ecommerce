import { PageIntro } from '@/components/layout/PageIntro';
import { OrderList } from '@/components/admin/OrderList';
import type { PaymentStatus } from '@/lib/admin-api';
import { PAYMENT_STATUS_ORDER } from '@/lib/admin-orders';

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const { payment } = await searchParams;
  const initial = PAYMENT_STATUS_ORDER.includes(payment as PaymentStatus)
    ? (payment as PaymentStatus)
    : undefined;
  return (
    <>
      <PageIntro eyebrow="Admin" title="Orders" />
      <OrderList initialPayment={initial} />
    </>
  );
}
