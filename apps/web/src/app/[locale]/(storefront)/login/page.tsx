import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageIntro } from '@/components/layout/PageIntro';
import { AuthForms } from '@/components/account/AuthForms';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';
import { getAuthProviders } from '@/lib/auth-providers';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return { title: t.account.signIn, robots: { index: false } };
}

export default async function LoginPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  const providers = await getAuthProviders();
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.pages.signIn} />
      <Suspense>
        <AuthForms google={providers.google} />
      </Suspense>
    </div>
  );
}
