import { AdminHeader } from '@/components/admin/AdminHeader';
import { InventoryTable } from '@/components/admin/InventoryTable';

export default function AdminInventoryPage() {
  return (
    <>
      <AdminHeader title="Inventory" />
      <InventoryTable />
    </>
  );
}
