import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Wordmark } from '@/components/brand/Wordmark';
import { CartLink } from '@/components/cart/CartLink';
import { SavedLink } from '@/components/product/SavedLink';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { AccountLink } from './AccountLink';
import { DesktopNav } from './DesktopNav';
import { MobileMenu } from './MobileMenu';
import { ScrollState } from './ScrollState';
import { SearchPanel } from './SearchPanel';
import styles from './SiteHeader.module.css';

/**
 * One row. Phones: menu | logo | search, saved, bag. Desktop: logo | categories
 * | search, language, account, saved, bag. Transparent over a hero that opens
 * the page, frosted once the page moves (see the CSS).
 */
export function SiteHeader({
  categories,
  locale,
  custom,
  sale,
}: {
  categories: CategoryNode[];
  locale?: Locale;
  /** Shows the custom-made section. */
  custom?: boolean;
  /** Something is on sale now: shows the Sale link. */
  sale?: boolean;
}) {
  const { t, href } = translator(locale);
  return (
    <header className={styles.header}>
      <ScrollState />
      <a href="#main" className="visually-hidden">
        {t.nav.skipToContent}
      </a>
      <div className={styles.row}>
        <MobileMenu categories={categories} custom={custom} sale={sale} />
        <Link href={href('/')} className={styles.logo} aria-label={t.nav.home}>
          <Wordmark />
        </Link>
        <DesktopNav categories={categories} custom={custom} sale={sale} />
        <div className={styles.actions}>
          <SearchPanel categories={categories} />
          <LanguageSwitcher className={styles.language} />
          <AccountLink className={styles.account} />
          <SavedLink className={styles.saved} />
          <CartLink />
        </div>
      </div>
    </header>
  );
}
