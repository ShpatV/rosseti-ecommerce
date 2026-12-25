import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CustomBuilder } from '@/components/custom/CustomBuilder';
import { PageIntro } from '@/components/layout/PageIntro';
import { getDictionary } from '@/i18n/dictionaries';
import { alternatesFor } from '@/i18n/paths';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { getCustomOptionsSafe } from '@/lib/custom-made';

// Rendered per request; the options are cached for 60s.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const locale = await localeFrom(params);
  const t = getDictionary(locale);
  return {
    title: t.custom.metaTitle,
    description: t.custom.metaDescription,
    alternates: alternatesFor('/custom', locale),
  };
}

export default async function CustomPage({ params }: { params: LocaleParams }) {
  const locale = await localeFrom(params);
  const t = getDictionary(locale);
  const options = await getCustomOptionsSafe(locale);
  if (!options) notFound();
  return (
    <div className="container">
      <PageIntro eyebrow={t.custom.nav} title={t.custom.title}>
        <p style={{ maxWidth: '60ch', marginBottom: 0 }}>{t.custom.intro}</p>
      </PageIntro>
      <CustomBuilder options={options} />
    </div>
  );
}
