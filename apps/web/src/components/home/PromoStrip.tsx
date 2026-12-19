import Image from 'next/image';
import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './PromoStrip.module.css';

/** Split editorial block: campaign image + copy. Falls back to the store visit block. */
export function PromoStrip({ banner, locale }: { banner?: Banner; locale?: Locale }) {
  const { t, href } = translator(locale);
  return (
    <section className={styles.strip}>
      <div className={styles.media}>
        {banner?.imageUrl ? (
          <Image
            src={banner.imageUrl}
            alt={banner.alt ?? banner.title}
            fill
            sizes="(min-width: 900px) 50vw, 100vw"
            className={styles.img}
            unoptimized={banner.imageUrl.endsWith('.svg')}
          />
        ) : (
          <div className={styles.tone} aria-hidden />
        )}
      </div>
      <div className={styles.copy}>
        <p className="eyebrow">{banner ? 'Rosseti' : t.home.visitStore}</p>
        <h2 className={styles.title}>{banner?.title ?? 'Albi Mall, Kati III'}</h2>
        <p className={styles.text}>{banner?.subtitle ?? t.home.storeText}</p>
        <Link href={href(banner?.ctaHref ?? '/shop')} className="btn btn-dark">
          {banner?.ctaLabel ?? t.home.shopOnline}
        </Link>
      </div>
    </section>
  );
}
