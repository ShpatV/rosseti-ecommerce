import { PageIntro } from '@/components/layout/PageIntro';
import { AlertSettingsForm } from '@/components/admin/AlertSettingsForm';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminAlertSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <AlertSettingsForm />
    </>
  );
}
