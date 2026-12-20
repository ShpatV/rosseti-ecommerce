import { Fragment } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { focusPosition, type Banner } from '@/lib/banners';
import { Wordmark } from '@/components/brand/Wordmark';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './Hero.module.css';

/** House campaign photos (Rosseti), used whenever no hero banner is live. */
const HOUSE = {
  desktop: '/images/campaign/hero-desktop.webp',
  mobile: '/images/campaign/hero-mobile.webp',
};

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

  // No live campaign: the house photos, with the default headline.
  const fallback = !b?.imageUrl;
  const desktop = fallback ? HOUSE.desktop : b!.imageUrl!;
  const mobile = fallback ? HOUSE.mobile : (b!.mobileImageUrl ?? b!.imageUrl!);
  const title = fallback ? t.home.heroTitle : b!.title;
  const subtitle = fallback ? t.home.heroSubtitle : b!.subtitle;
  const cta = fallback
    ? { href: '/shop', label: t.home.heroCta }
    : b!.ctaHref
      ? { href: b!.ctaHref, label: b!.ctaLabel ?? t.home.shopNow }
      : null;

  const alt = fallback ? t.home.heroAlt : (b!.alt ?? b!.title);
  // Focus point chosen in the admin keeps the subject in view on every screen.
  const position = fallback ? undefined : focusPosition(b);
  const focus = position ? { objectPosition: position } : undefined;
  return (
    <section className={styles.hero}>
      <Image
        src={mobile}
        alt={alt}
        fill
        priority
        quality={85}
        sizes="100vw"
        className={`${styles.media} ${styles.mobileOnly}`}
        style={focus}
        unoptimized={mobile.endsWith('.svg')}
      />
      <Image
        src={desktop}
        alt={alt}
        fill
        priority
        quality={85}
        sizes="100vw"
        className={`${styles.media} ${styles.desktopOnly}`}
        style={focus}
        unoptimized={desktop.endsWith('.svg')}
      />
      <div className={styles.scrim} />
      <div className={styles.content}>
        <Wordmark variant="spaced" className={styles.kicker} />
        <span className={styles.rule} aria-hidden />
        <h1 className={styles.title}>
          <Words text={title} />
        </h1>
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
        {cta && (
          <Link href={href(cta.href)} className="btn btn-light">
            {cta.label}
          </Link>
        )}
      </div>
      <span className={styles.cue} aria-hidden />
      <span className={styles.curtain} aria-hidden />
    </section>
  );
}
