import { redirect } from 'next/navigation';

/** Banners now live on the Homepage page, next to the section order. */
export default function AdminBannersPage() {
  redirect('/admin/home#banners');
}
