import type { Metadata } from 'next';
import { Suspense } from 'react';
import { CustomRequest } from '@/components/custom/CustomRequest';
import { PageIntro } from '@/components/layout/PageIntro';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom } from '@/i18n/params';

type Params = Promise<{ locale: string; key: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return {
    title: t.custom.request.title,
    // The address is the key to the request: keep it out of search and referrers.
    robots: { index: false },
    referrer: 'no-referrer',
  };
}

export default async function CustomRequestPage({ params }: { params: Params }) {
  const { key } = await params;
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.custom.nav} title={t.custom.request.title} />
      <Suspense>
        <CustomRequest accessKey={key} />
      </Suspense>
    </div>
  );
}
