import { PageIntro } from '@/components/layout/PageIntro';
import { InventoryTable } from '@/components/admin/InventoryTable';

export default function AdminInventoryPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Inventory" />
      <InventoryTable />
    </>
  );
}
