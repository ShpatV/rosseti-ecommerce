import { PageIntro } from '@/components/layout/PageIntro';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { TeamPage } from '@/components/admin/TeamPage';

export default function AdminTeamPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <TeamPage />
    </>
  );
}
