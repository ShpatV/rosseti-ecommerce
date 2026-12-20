import Image from 'next/image';
import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './CategoryTiles.module.css';

import { Reveal } from '@/components/motion/Reveal';

// Warm family only: chocolate, camel, espresso, tobacco, taupe.
const FALLBACK_TONES = ['#4a3428', '#a9825a', '#2b211b', '#6b4f3a', '#8c7a66'];

export function CategoryTiles({
  categories,
  locale,
  title,
}: {
  categories: CategoryNode[];
  locale?: Locale;
  /** Heading from Admin > Homepage; default "Shop by category". */
  title?: string | null;
}) {
  const { t, href } = translator(locale);
  const tiles = categories.slice(0, 5);
  if (!tiles.length) return null;
  return (
    <section aria-labelledby="shop-by-category">
      <div className="container section">
        <div className="section-head">
          <h2 id="shop-by-category">{title || t.home.shopByCategory}</h2>
          <Link href={href('/shop')}>{t.nav.viewAll}</Link>
        </div>
        <ul className={styles.grid}>
          {tiles.map((c, i) => (
            <Reveal as="li" key={c.slug} variant="wipe" delay={i * 120}>
              <Link
                href={href(`/shop/${c.slug}`)}
                className={styles.tile}
                style={{ background: FALLBACK_TONES[i % FALLBACK_TONES.length] }}
              >
                {c.imageUrl && (
                  <Image
                    src={c.imageUrl}
                    alt=""
                    fill
                    sizes="(min-width: 900px) 33vw, 50vw"
                    className={styles.img}
                    unoptimized={c.imageUrl.endsWith('.svg')}
                  />
                )}
                <span className={styles.label}>
                  <span className={styles.index}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={styles.name}>{c.name}</span>
                </span>
              </Link>
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
