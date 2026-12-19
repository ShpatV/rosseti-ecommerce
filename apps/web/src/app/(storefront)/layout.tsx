import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { CartProvider } from '@/components/cart/CartProvider';
import { getCategoriesSafe } from '@/lib/catalog';
import { getBanners } from '@/lib/banners';

export default async function StorefrontLayout({ children }: { children: React.ReactNode }) {
  const [categories, announcements] = await Promise.all([
    getCategoriesSafe(),
    getBanners('ANNOUNCEMENT'),
  ]);
  return (
    <CartProvider>
      <AnnouncementBar banners={announcements} />
      <SiteHeader categories={categories} />
      <main id="main">{children}</main>
      <SiteFooter categories={categories} />
    </CartProvider>
  );
}
