import { AdminHeader } from '@/components/admin/AdminHeader';
import { CustomOptionsForm } from '@/components/admin/CustomOptionsForm';

export default function AdminCustomOptionsPage() {
  return (
    <>
      <AdminHeader
        back={{ href: '/admin/custom', label: 'All requests' }}
        title="Fabrics and prices"
      >
        What customers can choose in the custom-made builder.
      </AdminHeader>
      <CustomOptionsForm />
    </>
  );
}
