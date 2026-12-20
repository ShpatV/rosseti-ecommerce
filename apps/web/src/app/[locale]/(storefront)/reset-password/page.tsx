import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageIntro } from '@/components/layout/PageIntro';
import { ResetPasswordForm } from '@/components/account/PasswordForms';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  // The token is in the URL: keep it out of search engines and other sites' logs.
  return { title: t.account.forgotTitle, robots: { index: false }, referrer: 'no-referrer' };
}

export default async function ResetPasswordPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.account.forgotTitle} />
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </div>
  );
}
