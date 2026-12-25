import Link from 'next/link';
import { AdminHeader } from '@/components/admin/AdminHeader';
import { CustomOptionsForm } from '@/components/admin/CustomOptionsForm';

export default function AdminCustomOptionsPage() {
  return (
    <>
      <AdminHeader title="Fabrics and prices">
        What customers can choose in the custom-made builder.{' '}
        <Link href="/admin/custom">Back to the requests</Link>
      </AdminHeader>
      <CustomOptionsForm />
    </>
  );
}
