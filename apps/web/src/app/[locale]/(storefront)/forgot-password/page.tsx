import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { ForgotPasswordForm } from '@/components/account/PasswordForms';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return { title: t.account.forgotTitle, robots: { index: false } };
}

export default async function ForgotPasswordPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.account.forgotTitle} />
      <ForgotPasswordForm />
    </div>
  );
}
