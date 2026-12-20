import { PageIntro } from '@/components/layout/PageIntro';
import { HomeBuilder } from '@/components/admin/HomeBuilder';
import { BannerManager } from '@/components/admin/BannerManager';

export default function AdminHomePage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Homepage" />
      <HomeBuilder />
      <BannerManager />
    </>
  );
}
