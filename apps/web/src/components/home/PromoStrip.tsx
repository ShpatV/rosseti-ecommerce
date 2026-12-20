import Image from 'next/image';
import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Reveal } from '@/components/motion/Reveal';
import styles from './PromoStrip.module.css';

/**
 * Editorial block: campaign image + copy. Without a campaign image it is a
 * calm, centred store-visit panel (no empty picture area).
 */
export function PromoStrip({ banner, locale }: { banner?: Banner; locale?: Locale }) {
  const { t, href } = translator(locale);
  const image = banner?.imageUrl;
  const copy = (
    <Reveal className={styles.copy}>
      <p className="eyebrow">{banner ? 'Rosseti' : t.home.visitStore}</p>
      <h2 className={styles.title}>{banner?.title ?? 'Albi Mall, Kati III'}</h2>
      <span className={styles.rule} aria-hidden />
      <p className={styles.text}>{banner?.subtitle ?? t.home.storeText}</p>
      <Link href={href(banner?.ctaHref ?? '/shop')} className="btn btn-dark">
        {banner?.ctaLabel ?? t.home.shopOnline}
      </Link>
    </Reveal>
  );
  if (!image) {
    return <section className={`${styles.strip} ${styles.solo}`}>{copy}</section>;
  }
  return (
    <section className={styles.strip}>
      <div className={styles.media}>
        <Image
          src={image}
          alt={banner.alt ?? banner.title}
          fill
          sizes="(min-width: 900px) 50vw, 100vw"
          className={styles.img}
          unoptimized={image.endsWith('.svg')}
        />
      </div>
      {copy}
    </section>
  );
}
