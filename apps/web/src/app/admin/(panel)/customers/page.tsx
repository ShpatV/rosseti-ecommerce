import { PageIntro } from '@/components/layout/PageIntro';
import { CustomerList } from '@/components/admin/CustomerList';

export default function AdminCustomersPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Customers" />
      <CustomerList />
    </>
  );
}
