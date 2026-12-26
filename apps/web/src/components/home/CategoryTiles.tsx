import Image from 'next/image';
import Link from 'next/link';
import type { CategoryNode, Facets } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { plural } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import { quickFilters } from '@/lib/quick-filters';
import { Reveal } from '@/components/motion/Reveal';
import { Icon } from '@/components/ui/Icon';
import styles from './CategoryTiles.module.css';

const MAX_TILES = 5;

/**
 * "Shop by category": an asymmetric photo grid (tall lead tile, then a wide
 * and a narrow one per row, mirrored), with one-tap filters above it.
 */
export function CategoryTiles({
  categories,
  locale,
  title,
  facets,
}: {
  categories: CategoryNode[];
  locale?: Locale;
  /** Heading from Admin > Homepage; default "Shop by category". */
  title?: string | null;
  /** Facets of the whole shop, for the quick filters. */
  facets?: Facets;
}) {
  const { t, href } = translator(locale);
  const tiles = categories.slice(0, MAX_TILES);
  if (!tiles.length) return null;
  const filters = facets ? quickFilters(facets, t) : [];
  return (
    <section aria-labelledby="shop-by-category" className="container section">
      <div className="section-head">
        <h2 id="shop-by-category">{title || t.home.shopByCategory}</h2>
        <Link href={href('/shop')}>{t.nav.viewAll}</Link>
      </div>
      {filters.length > 0 && (
        <ul className={styles.filters} aria-label={t.home.quickFilters}>
          {filters.map((f) => (
            <li key={f.href}>
              <Link href={href(f.href)}>{f.label}</Link>
            </li>
          ))}
        </ul>
      )}
      <ul className={styles.grid} data-count={tiles.length}>
        {tiles.map((c, i) => (
          <Reveal as="li" key={c.slug} delay={i * 80}>
            <Link href={href(`/shop/${c.slug}`)} className={styles.tile}>
              {c.imageUrl && (
                <Image
                  src={c.imageUrl}
                  alt=""
                  fill
                  sizes={
                    i === 0 ? '(min-width: 900px) 42vw, 100vw' : '(min-width: 900px) 33vw, 50vw'
                  }
                  className={styles.img}
                  unoptimized={c.imageUrl.endsWith('.svg')}
                />
              )}
              <span className={styles.label}>
                <span className={styles.name}>{c.name}</span>
                {c.productCount !== undefined && (
                  <>
                    <span className="visually-hidden">
                      , {plural(c.productCount, t.catalog.productsOne, t.catalog.productsOther)}
                    </span>
                    <span aria-hidden="true" className={styles.count}>
                      {String(c.productCount).padStart(2, '0')}
                    </span>
                  </>
                )}
                <Icon name="arrow" className={styles.arrow} />
              </span>
            </Link>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}
