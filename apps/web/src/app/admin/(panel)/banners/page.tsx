import { PageIntro } from '@/components/layout/PageIntro';
import { BannerManager } from '@/components/admin/BannerManager';

export default function AdminBannersPage() {
  return (
    <>
      <PageIntro eyebrow="Admin" title="Banners" />
      <BannerManager />
    </>
  );
}
