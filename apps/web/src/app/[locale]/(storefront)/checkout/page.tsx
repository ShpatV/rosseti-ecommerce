import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { CheckoutForm } from '@/components/checkout/CheckoutForm';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return { title: t.pages.checkout, robots: { index: false } };
}

export default async function CheckoutPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.pages.checkout} title={t.pages.checkoutTitle} />
      <CheckoutForm />
    </div>
  );
}
