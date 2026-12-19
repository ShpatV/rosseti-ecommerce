import { PageIntro } from '@/components/layout/PageIntro';
import { StoreSettingsForm } from '@/components/admin/StoreSettingsForm';

export default function AdminSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <StoreSettingsForm />
    </>
  );
}
