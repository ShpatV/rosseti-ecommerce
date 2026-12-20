import { AdminHeader } from '@/components/admin/AdminHeader';
import { ChangePasswordForm } from '@/components/admin/ChangePasswordForm';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminPasswordPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <ChangePasswordForm />
    </>
  );
}
