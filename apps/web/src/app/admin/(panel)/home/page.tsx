import { AdminHeader } from '@/components/admin/AdminHeader';
import { HomeBuilder } from '@/components/admin/HomeBuilder';
import { BannerManager } from '@/components/admin/BannerManager';

export default function AdminHomePage() {
  return (
    <>
      <AdminHeader title="Homepage" />
      <HomeBuilder />
      <BannerManager />
    </>
  );
}
