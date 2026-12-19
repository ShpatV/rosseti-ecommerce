import type { Metadata } from 'next';
import { OrderConfirmation } from '@/components/checkout/OrderConfirmation';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return { title: t.checkout.confirmedTitle, robots: { index: false } };
}

export default async function ConfirmationPage({ params }: { params: LocaleParams }) {
  await localeFrom(params);
  return (
    <div className="container" style={{ paddingTop: 'var(--space-12)' }}>
      <OrderConfirmation />
    </div>
  );
}
