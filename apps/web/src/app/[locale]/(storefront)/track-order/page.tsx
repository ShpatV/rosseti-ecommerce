import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageIntro } from '@/components/layout/PageIntro';
import { TrackOrder } from '@/components/account/TrackOrder';
import { getDictionary } from '@/i18n/dictionaries';
import { alternatesFor } from '@/i18n/paths';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = await localeFrom(params);
  const t = getDictionary(locale);
  return {
    title: t.track.title,
    alternates: alternatesFor('/track-order', locale),
    // Per-visitor results: keep the order number out of referrers and search.
    robots: { index: false },
    referrer: 'no-referrer',
  };
}

export default async function TrackOrderPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.track.title} />
      <Suspense>
        <TrackOrder />
      </Suspense>
    </div>
  );
}
