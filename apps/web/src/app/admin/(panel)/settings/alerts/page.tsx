import { AdminHeader } from '@/components/admin/AdminHeader';
import { AlertSettingsForm } from '@/components/admin/AlertSettingsForm';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminAlertSettingsPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <AlertSettingsForm />
    </>
  );
}
