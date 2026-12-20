import { Fragment } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import { Wordmark } from '@/components/brand/Wordmark';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './Hero.module.css';

/** Each word rises out of its own mask, one after another (pure CSS). */
function Words({ text }: { text: string }) {
  return text.split(/\s+/).map((w, i) => (
    <Fragment key={i}>
      {i > 0 && ' '}
      <span className={styles.mask}>
        <span data-word className={styles.word} style={{ '--i': i } as React.CSSProperties}>
          {w}
        </span>
      </span>
    </Fragment>
  ));
}

/**
 * Full-bleed campaign hero. Art direction: a portrait crop for phones and a
 * landscape crop for desktop, each loaded only where it is shown. The image
 * is the LCP element, so it gets priority and a slightly higher quality.
 */
export function Hero({ banners, locale }: { banners: Banner[]; locale?: Locale }) {
  const { t, href } = translator(locale);
  const b = banners[0];

  if (!b?.imageUrl) {
    return (
      <section className={`${styles.hero} ${styles.fallback}`}>
        <div className={styles.content}>
          <Wordmark variant="spaced" className={styles.kicker} />
          <span className={styles.rule} aria-hidden />
          <h1 className={styles.title}>
            <Words text={t.home.heroTitle} />
          </h1>
          <p className={styles.subtitle}>{t.home.heroSubtitle}</p>
          <Link href={href('/shop')} className="btn btn-light">
            {t.home.heroCta}
          </Link>
        </div>
        <span className={styles.cue} aria-hidden />
        <span className={styles.curtain} aria-hidden />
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
        <span className={styles.rule} aria-hidden />
        <h1 className={styles.title}>
          <Words text={b.title} />
        </h1>
        {b.subtitle && <p className={styles.subtitle}>{b.subtitle}</p>}
        {b.ctaHref && (
          <Link href={href(b.ctaHref)} className="btn btn-light">
            {b.ctaLabel ?? t.home.shopNow}
          </Link>
        )}
      </div>
      <span className={styles.cue} aria-hidden />
      <span className={styles.curtain} aria-hidden />
    </section>
  );
}
