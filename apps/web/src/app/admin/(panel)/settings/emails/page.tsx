import { AdminHeader } from '@/components/admin/AdminHeader';
import { EmailBuilder } from '@/components/admin/EmailBuilder';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminEmailSettingsPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <EmailBuilder />
    </>
  );
}
