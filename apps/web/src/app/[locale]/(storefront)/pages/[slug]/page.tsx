import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { PageIntro } from '@/components/layout/PageIntro';
import { InfoText } from '@/components/info/InfoText';
import { isLocale, type Locale } from '@/i18n/config';
import { format, getDictionary } from '@/i18n/dictionaries';
import { alternatesFor } from '@/i18n/paths';
import { ApiError } from '@/lib/api';
import { formatOrderDate } from '@/lib/account';
import { getInfoPage } from '@/lib/pages';

type Params = Promise<{ locale: string; slug: string }>;

const load = cache(async (slug: string, locale: Locale) => {
  try {
    return await getInfoPage(slug, locale);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) notFound();
    throw err;
  }
});

const summary = (body: string) =>
  body
    .split(/\n\s*\n/)
    .find((b) => !b.trim().startsWith('#') && !b.trim().startsWith('-'))
    ?.replace(/\s+/g, ' ')
    .trim()
    .slice(0, 160);

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const page = await load(slug, locale);
  return {
    title: page.title,
    description: summary(page.body),
    alternates: alternatesFor(`/pages/${page.slug}`, locale),
    openGraph: { title: page.title, description: summary(page.body) },
  };
}

export default async function InfoPageRoute({ params }: { params: Params }) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  const page = await load(slug, locale);
  const t = getDictionary(locale);
  return (
    <div className="container">
      <PageIntro eyebrow="Rosseti" title={page.title}>
        {page.updatedAt && (
          <p>{format(t.info.updated, { date: formatOrderDate(page.updatedAt, locale) })}</p>
        )}
      </PageIntro>
      <InfoText text={page.body} />
    </div>
  );
}
