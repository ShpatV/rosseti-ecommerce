import { AdminHeader } from '@/components/admin/AdminHeader';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

/** The title and tabs stay in place; only the section under them changes. */
export default function AdminSettingsLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      {children}
    </>
  );
}
