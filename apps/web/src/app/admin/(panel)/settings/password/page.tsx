import { PageIntro } from '@/components/layout/PageIntro';
import { ChangePasswordForm } from '@/components/admin/ChangePasswordForm';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminPasswordPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <ChangePasswordForm />
    </>
  );
}
