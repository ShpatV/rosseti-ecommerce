import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { BagView } from '@/components/cart/BagView';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  return { title: t.bag.title, robots: { index: false } };
}

export default async function CartPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.pages.cart} title={t.bag.title} />
      <BagView />
    </div>
  );
}
