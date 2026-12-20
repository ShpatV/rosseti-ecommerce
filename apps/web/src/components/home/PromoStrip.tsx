import Image from 'next/image';
import Link from 'next/link';
import { focusPosition, type Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { Reveal } from '@/components/motion/Reveal';
import styles from './PromoStrip.module.css';

const STORE_FRONT = '/images/campaign/store-front.webp';

/** Editorial block: campaign image + copy; by default the store front and a store-visit invitation. */
export function PromoStrip({ banner, locale }: { banner?: Banner; locale?: Locale }) {
  const { t, href } = translator(locale);
  // No campaign set: the real store front with the visit-the-store copy.
  const image = banner?.imageUrl ?? STORE_FRONT;
  const alt = banner?.imageUrl ? (banner.alt ?? banner.title) : t.home.storeAlt;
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
  return (
    <section className={styles.strip}>
      <div className={styles.media}>
        <Image
          src={image}
          alt={alt}
          fill
          sizes="(min-width: 900px) 50vw, 100vw"
          className={styles.img}
          style={banner?.imageUrl ? { objectPosition: focusPosition(banner) } : undefined}
          unoptimized={image.endsWith('.svg')}
        />
      </div>
      {copy}
    </section>
  );
}
