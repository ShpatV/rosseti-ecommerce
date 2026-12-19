import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Wordmark } from '@/components/brand/Wordmark';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import styles from './SiteFooter.module.css';

export function SiteFooter({
  categories,
  locale,
}: {
  categories: CategoryNode[];
  locale?: Locale;
}) {
  const { t, href } = translator(locale);
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brand}>
          <Wordmark />
          <p>{t.footer.tagline}</p>
          <LanguageSwitcher />
        </div>
        <nav aria-label={t.footer.shop} className={styles.col}>
          <h2>{t.footer.shop}</h2>
          <Link href={href('/shop?sort=newest')}>{t.nav.newIn}</Link>
          {categories.slice(0, 5).map((c) => (
            <Link key={c.slug} href={href(`/shop/${c.slug}`)}>
              {c.name}
            </Link>
          ))}
        </nav>
        <div className={styles.col}>
          <h2>{t.footer.store}</h2>
          <p>Albi Mall, Kati III</p>
          <p>{t.footer.city}</p>
        </div>
        <div className={styles.col}>
          <h2>{t.footer.deliveryPayment}</h2>
          <p>{t.footer.cash}</p>
          <p>{t.footer.card}</p>
          <a href="https://www.instagram.com/rosseti.ks/" target="_blank" rel="noopener noreferrer">
            Instagram @rosseti.ks
          </a>
        </div>
      </div>
      <div className={styles.legal}>
        <span>© {new Date().getFullYear()} Rosseti – 1 SH.P.K.</span>
      </div>
    </footer>
  );
}
