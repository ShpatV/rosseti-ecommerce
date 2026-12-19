import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { AccountOrders } from '@/components/account/AccountOrders';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export const metadata: Metadata = { robots: { index: false } };

export default async function AccountOrdersPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container" style={{ paddingBottom: 'var(--space-16)' }}>
      <PageIntro eyebrow={t.nav.account} title={t.pages.orders} />
      <AccountOrders />
    </div>
  );
}
