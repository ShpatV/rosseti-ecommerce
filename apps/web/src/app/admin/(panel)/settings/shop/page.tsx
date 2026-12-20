import { PageIntro } from '@/components/layout/PageIntro';
import { SettingsTabs } from '@/components/admin/SettingsTabs';
import { ShopProfileForm } from '@/components/admin/ShopProfileForm';

export default function AdminShopSettingsPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Settings" />
      <SettingsTabs />
      <ShopProfileForm />
    </>
  );
}
