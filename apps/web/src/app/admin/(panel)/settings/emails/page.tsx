import { PageIntro } from '@/components/layout/PageIntro';
import { EmailBuilder } from '@/components/admin/EmailBuilder';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminEmailSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <EmailBuilder />
    </>
  );
}
