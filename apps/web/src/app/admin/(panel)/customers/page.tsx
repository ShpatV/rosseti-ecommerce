import { AdminHeader } from '@/components/admin/AdminHeader';
import { CustomerList } from '@/components/admin/CustomerList';

export default function AdminCustomersPage() {
  return (
    <>
      <AdminHeader title="Customers" />
      <CustomerList />
    </>
  );
}
