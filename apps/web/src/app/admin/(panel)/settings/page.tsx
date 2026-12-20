import { AdminHeader } from '@/components/admin/AdminHeader';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { StoreSettingsForm } from '@/components/admin/StoreSettingsForm';

export default function AdminSettingsPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <StoreSettingsForm />
    </>
  );
}
