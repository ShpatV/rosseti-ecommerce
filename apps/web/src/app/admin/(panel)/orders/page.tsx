import { AdminHeader } from '@/components/admin/AdminHeader';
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
      <AdminHeader title="Orders" />
      <OrderList initialPayment={initial} />
    </>
  );
}
