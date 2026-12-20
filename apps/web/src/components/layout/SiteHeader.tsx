import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Wordmark } from '@/components/brand/Wordmark';
import { CartLink } from '@/components/cart/CartLink';
import { SavedLink } from '@/components/product/SavedLink';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { Icon } from '@/components/ui/Icon';
import { AccountLink } from './AccountLink';
import { MobileMenu } from './MobileMenu';
import { ScrollState } from './ScrollState';
import styles from './SiteHeader.module.css';

/** Phones: menu | logo | saved, bag. Desktop: categories | logo | search, language, account, saved, bag (icons). */
export function SiteHeader({
  categories,
  locale,
}: {
  categories: CategoryNode[];
  locale?: Locale;
}) {
  const { t, href } = translator(locale);
  return (
    <header className={styles.header}>
      <ScrollState />
      <a href="#main" className="visually-hidden">
        {t.nav.skipToContent}
      </a>
      <div className={styles.inner}>
        <div className={styles.left}>
          <MobileMenu categories={categories} />
          <nav aria-label={t.nav.main} className={styles.desktopNav}>
            <Link href={href('/shop?sort=newest')}>{t.nav.newIn}</Link>
            {categories.slice(0, 4).map((c) => (
              <Link key={c.slug} href={href(`/shop/${c.slug}`)}>
                {c.name}
              </Link>
            ))}
            <Link href={href('/shop')}>{t.nav.shopAll}</Link>
          </nav>
        </div>
        <Link href={href('/')} className={styles.logo} aria-label={t.nav.home}>
          <Wordmark />
        </Link>
        <div className={styles.right}>
          <form action={href('/shop')} role="search" className={styles.search}>
            <Icon name="search" size={18} className={styles.searchIcon} />
            <input
              type="search"
              name="q"
              aria-label={t.nav.searchProducts}
              placeholder={t.nav.search}
            />
          </form>
          <LanguageSwitcher className={styles.desktopOnly} />
          <div className={styles.actions}>
            <AccountLink className={styles.desktopOnly} />
            <SavedLink />
            <CartLink />
          </div>
        </div>
      </div>
    </header>
  );
}
