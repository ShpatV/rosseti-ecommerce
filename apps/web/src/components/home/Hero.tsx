import { Fragment } from 'react';
import { getImageProps } from 'next/image';
import Link from 'next/link';
import { focusPosition, type Banner } from '@/lib/banners';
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
 * Full-viewport campaign hero. Art direction: a portrait crop for phones and a
 * landscape crop for desktop in one <picture>, so only the crop on screen is
 * downloaded. It is the LCP element: high priority, slightly higher quality.
 */
export function Hero({
  banners,
  locale,
  lead = false,
}: {
  banners: Banner[];
  locale?: Locale;
  /** First thing on the page: it runs up under the header, which turns transparent. */
  lead?: boolean;
}) {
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
  // Full-height photos are cropped at the sides on tall screens, so they are drawn
  // wider than the window there: `sizes` follows the height to stay sharp.
  const photo = (src: string, sizes: string) =>
    getImageProps({
      src,
      alt,
      sizes,
      fill: true,
      quality: 85,
      loading: 'eager',
      fetchPriority: 'high',
      unoptimized: src.endsWith('.svg'),
    }).props;
  const tall = photo(mobile, '(max-aspect-ratio: 9/10) 91vh, 100vw');
  const wide = photo(desktop, '(max-aspect-ratio: 16/9) 178vh, 100vw');
  return (
    <section className={styles.hero} data-lead-hero={lead || undefined}>
      <picture>
        <source media="(min-width: 768px)" srcSet={wide.srcSet ?? wide.src} sizes={wide.sizes} />
        <img {...tall} alt={alt} className={styles.media} style={{ ...tall.style, ...focus }} />
      </picture>
      <div className={styles.scrim} />
      <div className={styles.content}>
        <h1 className={styles.title}>
          <Words text={title} />
        </h1>
        {(subtitle || cta) && (
          <div className={styles.foot}>
            {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            {cta && (
              <Link href={href(cta.href)} className="btn btn-light">
                {cta.label}
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
