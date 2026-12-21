import Image from 'next/image';
import Link from 'next/link';
import { focusPosition, type Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import { mapLink, telLink, type PublicShopProfile } from '@/lib/shop';
import { Reveal } from '@/components/motion/Reveal';
import styles from './PromoStrip.module.css';

const STORE_FRONT = '/images/campaign/store-front.webp';

/**
 * Half photo, half text inside one hairline frame. By default the real store
 * with its address, hours and phone from Admin > Settings > Shop details; a
 * live promo banner replaces it.
 */
export function PromoStrip({
  banner,
  locale,
  shop,
}: {
  banner?: Banner;
  locale?: Locale;
  shop?: PublicShopProfile | null;
}) {
  const { t, href } = translator(locale);
  const image = banner?.imageUrl ?? STORE_FRONT;
  const alt = banner?.imageUrl ? (banner.alt ?? banner.title) : t.home.storeAlt;
  return (
    <section className={`container ${styles.section}`}>
      <div className={styles.frame}>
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
        <Reveal className={styles.copy}>
          <p className={styles.kicker}>{banner ? 'Rosseti' : t.home.visitStore}</p>
          <h2 className={styles.title}>
            {banner?.title ?? (shop?.address || 'Albi Mall, Kati III')}
          </h2>
          <p className={styles.text}>{banner ? banner.subtitle : t.home.storeText}</p>
          {!banner && (
            <ul className={styles.facts}>
              <li>{shop?.city || t.footer.city}</li>
              {shop?.hours && <li>{format(t.home.openHours, { hours: shop.hours })}</li>}
              {shop?.phone && (
                <li>
                  <a href={telLink(shop.phone)}>{shop.phone}</a>
                </li>
              )}
            </ul>
          )}
          <div className={styles.actions}>
            <Link href={href(banner?.ctaHref ?? '/shop')} className="btn btn-dark">
              {banner?.ctaLabel ?? t.home.shopOnline}
            </Link>
            {!banner && (
              <a
                href={mapLink(shop)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-outline"
              >
                {t.home.viewOnMap}
              </a>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
