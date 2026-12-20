import { AdminHeader } from '@/components/admin/AdminHeader';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { TeamPage } from '@/components/admin/TeamPage';

export default function AdminTeamPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <TeamPage />
    </>
  );
}
