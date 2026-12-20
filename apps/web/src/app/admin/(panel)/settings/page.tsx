import { PageIntro } from '@/components/layout/PageIntro';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { StoreSettingsForm } from '@/components/admin/StoreSettingsForm';

export default function AdminSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <StoreSettingsForm />
    </>
  );
}
