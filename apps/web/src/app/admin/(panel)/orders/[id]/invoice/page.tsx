import { AdminInvoice } from '@/components/admin/AdminInvoice';

export default async function AdminInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminInvoice id={id} />;
}
