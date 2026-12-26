import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { NavigationProgress } from '@/components/layout/NavigationProgress';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { CartProvider } from '@/components/cart/CartProvider';
import { isLocale } from '@/i18n/config';
import { getCategoriesSafe, hasSale } from '@/lib/catalog';
import { getBanners } from '@/lib/banners';
import { getShopProfileSafe } from '@/lib/shop';
import { listInfoPages } from '@/lib/pages';
import { getCustomOptionsSafe } from '@/lib/custom-made';
import { getAssistantSafe } from '@/lib/assistant';
import { Assistant } from '@/components/assistant/Assistant';
import { ConsentBanner } from '@/components/consent/ConsentBanner';
import { WebVitals } from '@/components/consent/WebVitals';

export default async function StorefrontLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  const [categories, announcements, shop, pages, custom, sale, assistant] = await Promise.all([
    getCategoriesSafe(locale),
    getBanners('ANNOUNCEMENT', locale),
    getShopProfileSafe(),
    listInfoPages(locale),
    getCustomOptionsSafe(locale),
    hasSale(),
    getAssistantSafe(locale),
  ]);
  return (
    <CartProvider>
      <Suspense>
        <NavigationProgress />
      </Suspense>
      <AnnouncementBar banners={announcements} locale={locale} />
      <SiteHeader categories={categories} locale={locale} custom={!!custom} sale={sale} />
      <main id="main">{props.children}</main>
      <SiteFooter
        categories={categories}
        locale={locale}
        shop={shop}
        pages={pages}
        custom={!!custom}
        sale={sale}
      />
      {assistant.enabled && (
        <Assistant
          suggestions={assistant.suggestions}
          ai={assistant.ai}
          phone={shop?.phone ?? null}
          instagram={shop?.instagram ?? null}
        />
      )}
      <ConsentBanner />
      <WebVitals />
    </CartProvider>
  );
}
