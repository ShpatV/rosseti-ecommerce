import { PageIntro } from '@/components/layout/PageIntro';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export default async function AccountPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.pages.profile} />
    </div>
  );
}
