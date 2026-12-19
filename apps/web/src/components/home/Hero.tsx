import Image from 'next/image';
import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import { Wordmark } from '@/components/brand/Wordmark';
import styles from './Hero.module.css';

/**
 * Full-bleed campaign hero. Art direction: a portrait crop for phones and a
 * landscape crop for desktop, each loaded only where it is shown. The image
 * is the LCP element, so it gets priority and a slightly higher quality.
 */
export function Hero({ banners }: { banners: Banner[] }) {
  const b = banners[0];

  if (!b?.imageUrl) {
    return (
      <section className={`${styles.hero} ${styles.fallback}`}>
        <div className={styles.content}>
          <Wordmark variant="spaced" className={styles.kicker} />
          <h1 className={styles.title}>Tailored for the season</h1>
          <p className={styles.subtitle}>Suits, coats, knitwear and leather shoes</p>
          <Link href="/shop" className="btn btn-light">
            Shop the collection
          </Link>
        </div>
      </section>
    );
  }

  const alt = b.alt ?? b.title;
  return (
    <section className={styles.hero}>
      <Image
        src={b.mobileImageUrl ?? b.imageUrl}
        alt={alt}
        fill
        priority
        quality={85}
        sizes="100vw"
        className={`${styles.media} ${styles.mobileOnly}`}
        unoptimized={(b.mobileImageUrl ?? b.imageUrl).endsWith('.svg')}
      />
      <Image
        src={b.imageUrl}
        alt={alt}
        fill
        priority
        quality={85}
        sizes="100vw"
        className={`${styles.media} ${styles.desktopOnly}`}
        unoptimized={b.imageUrl.endsWith('.svg')}
      />
      <div className={styles.scrim} />
      <div className={styles.content}>
        <Wordmark variant="spaced" className={styles.kicker} />
        <h1 className={styles.title}>{b.title}</h1>
        {b.subtitle && <p className={styles.subtitle}>{b.subtitle}</p>}
        {b.ctaHref && (
          <Link href={b.ctaHref} className="btn btn-light">
            {b.ctaLabel ?? 'Shop now'}
          </Link>
        )}
      </div>
    </section>
  );
}
