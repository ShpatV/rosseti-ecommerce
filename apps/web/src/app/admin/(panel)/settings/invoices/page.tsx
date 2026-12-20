import { PageIntro } from '@/components/layout/PageIntro';
import { InvoiceBuilder } from '@/components/admin/InvoiceBuilder';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminInvoiceSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <InvoiceBuilder />
    </>
  );
}
