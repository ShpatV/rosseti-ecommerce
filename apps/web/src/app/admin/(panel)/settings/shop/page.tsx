import { AdminHeader } from '@/components/admin/AdminHeader';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { ShopProfileForm } from '@/components/admin/ShopProfileForm';

export default function AdminShopSettingsPage() {
  return (
    <>
      <AdminHeader title="Settings" />
      <SettingsTabs />
      <ShopProfileForm />
    </>
  );
}
