import { CookieSettingsButton } from '@/components/consent/ConsentBanner';
import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import { Wordmark } from '@/components/brand/Wordmark';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { telLink, type PublicShopProfile } from '@/lib/shop';
import type { InfoPageLink } from '@/lib/pages';
import styles from './SiteFooter.module.css';

export function SiteFooter({
  categories,
  locale,
  shop,
  pages = [],
  custom,
  sale,
}: {
  categories: CategoryNode[];
  locale?: Locale;
  /** From Admin > Settings > Shop details; built-in details when not saved. */
  shop?: PublicShopProfile | null;
  /** Published info pages from Admin > Pages. */
  pages?: InfoPageLink[];
  /** Shows the custom-made section. */
  custom?: boolean;
  /** Something is on sale now: shows the Sale link. */
  sale?: boolean;
}) {
  const { t, href } = translator(locale);
  const instagram = shop ? shop.instagram : 'https://www.instagram.com/rosseti.ks/';
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <p>{t.footer.tagline}</p>
          <LanguageSwitcher tone="dark" />
        </div>
        <nav aria-label={t.footer.shop} className={styles.col}>
          <h2>{t.footer.shop}</h2>
          <Link href={href('/shop?sort=newest')}>{t.nav.newIn}</Link>
          {sale && <Link href={href('/shop?sale=true')}>{t.sale.title}</Link>}
          {categories.slice(0, 5).map((c) => (
            <Link key={c.slug} href={href(`/shop/${c.slug}`)}>
              {c.name}
            </Link>
          ))}
          {custom && <Link href={href('/custom')}>{t.custom.nav}</Link>}
        </nav>
        <nav aria-label={t.footer.help} className={styles.col}>
          <h2>{t.footer.help}</h2>
          <Link href={href('/track-order')}>{t.footer.trackOrder}</Link>
          {pages.map((p) => (
            <Link key={p.slug} href={href(`/pages/${p.slug}`)}>
              {p.title}
            </Link>
          ))}
        </nav>
        <div className={styles.col}>
          <h2>{t.footer.store}</h2>
          <p>{shop?.address || 'Albi Mall, Kati III'}</p>
          <p>{shop?.city || t.footer.city}</p>
          {shop?.hours && <p>{format(t.home.openHours, { hours: shop.hours })}</p>}
          {shop?.phone && <a href={telLink(shop.phone)}>{shop.phone}</a>}
          {shop?.email && <a href={`mailto:${shop.email}`}>{shop.email}</a>}
        </div>
        <div className={styles.col}>
          <h2>{t.footer.deliveryPayment}</h2>
          <p>{t.footer.cash}</p>
          <p>{t.footer.card}</p>
          {instagram && (
            <a href={instagram} target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          )}
          {shop?.facebook && (
            <a href={shop.facebook} target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
          )}
        </div>
      </div>
      {/* The house sign, edge to edge like over the store door. */}
      <div className={styles.sign}>
        <Wordmark />
      </div>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Rosseti – 1 SH.P.K.</span>
        <CookieSettingsButton className={styles.cookieButton} />
      </div>
    </footer>
  );
}
