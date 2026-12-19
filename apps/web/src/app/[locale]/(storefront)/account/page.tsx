import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { AccountOverview } from '@/components/account/AccountOverview';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.pages.profile} />
      <AccountOverview />
    </div>
  );
}
