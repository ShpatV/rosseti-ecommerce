import { AdminHeader } from '@/components/admin/AdminHeader';
import { InvoiceBuilder } from '@/components/admin/InvoiceBuilder';
import { SettingsTabs } from '@/components/admin/SettingsTabs';

export default function AdminInvoiceSettingsPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <InvoiceBuilder />
    </>
  );
}
