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
 * Phones: menu | logo | saved, bag.
 * Desktop, two rows like a tailoring house: search, language | logo | account,
 * saved, bag; then the category row with its panels, centred under the logo.
 */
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
      <div className={styles.top}>
        <div className={styles.left}>
          <MobileMenu categories={categories} />
          <SearchPanel categories={categories} />
          <LanguageSwitcher className={styles.desktopOnly} />
        </div>
        <Link href={href('/')} className={styles.logo} aria-label={t.nav.home}>
          <Wordmark />
        </Link>
        <div className={styles.actions}>
          <AccountLink className={styles.desktopOnly} />
          <SavedLink />
          <CartLink />
        </div>
      </div>
      <DesktopNav categories={categories} />
    </header>
  );
}
