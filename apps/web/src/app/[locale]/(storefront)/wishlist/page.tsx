import type { Metadata } from 'next';
import { PageIntro } from '@/components/layout/PageIntro';
import { WishlistView } from '@/components/product/SavedProducts';
import { getDictionary } from '@/i18n/dictionaries';
import { localeFrom, type LocaleParams } from '@/i18n/params';

export async function generateMetadata({ params }: { params: LocaleParams }): Promise<Metadata> {
  const t = getDictionary(await localeFrom(params));
  // Per-browser list: nothing for search engines here.
  return { title: t.wishlist.title, robots: { index: false } };
}

export default async function WishlistPage({ params }: { params: LocaleParams }) {
  const t = getDictionary(await localeFrom(params));
  return (
    <div className="container">
      <PageIntro eyebrow={t.nav.account} title={t.wishlist.title} />
      <WishlistView />
    </div>
  );
}
