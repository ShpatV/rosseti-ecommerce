import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { instrument, jakarta } from '../fonts';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { isLocale, locales } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { alternatesFor } from '@/i18n/paths';
import '@/styles/globals.css';

type Params = Promise<{ locale: string }>;

// Only /en (served at clean URLs) and /sq exist; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => locales.map((locale) => ({ locale }));

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getDictionary(locale);
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
    title: { default: t.meta.title, template: '%s · Rosseti' },
    description: t.meta.description,
    alternates: alternatesFor('/', locale),
    applicationName: 'Rosseti',
    formatDetection: { telephone: false },
    openGraph: {
      type: 'website',
      siteName: 'Rosseti',
      locale: locale === 'sq' ? 'sq_XK' : 'en_US',
      alternateLocale: locale === 'sq' ? ['en_US'] : ['sq_XK'],
      title: t.meta.title,
      description: t.meta.description,
      images: [{ url: '/images/campaign/hero-desktop.webp', alt: t.home.heroAlt }],
    },
    twitter: { card: 'summary_large_image' },
  };
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#181512' };

export default async function LocaleLayout(props: { children: React.ReactNode; params: Params }) {
  const { locale } = await props.params;
  if (!isLocale(locale)) notFound();
  return (
    <html lang={locale} className={`${jakarta.variable} ${instrument.variable}`}>
      <body>
        <I18nProvider locale={locale}>{props.children}</I18nProvider>
      </body>
    </html>
  );
}
