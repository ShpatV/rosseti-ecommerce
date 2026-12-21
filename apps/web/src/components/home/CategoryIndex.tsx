import Link from 'next/link';
import type { CategoryNode } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { plural } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import styles from './CategoryIndex.module.css';

/**
 * The category index right under the hero: every category in the editorial
 * serif with its product count. On phones it is one swipeable row, so shoppers
 * reach a category without opening the menu.
 */
export function CategoryIndex({
  categories,
  locale,
}: {
  categories: CategoryNode[];
  locale?: Locale;
}) {
  if (!categories.length) return null;
  const { t, href } = translator(locale);
  return (
    <nav aria-label={t.nav.categories} className={styles.band}>
      <ul className={styles.list}>
        {categories.map((c) => (
          <li key={c.slug}>
            <Link href={href(`/shop/${c.slug}`)} className={styles.link}>
              <span>{c.name}</span>
              {c.productCount !== undefined && (
                <>
                  <span className="visually-hidden">
                    , {plural(c.productCount, t.catalog.productsOne, t.catalog.productsOther)}
                  </span>
                  <sup aria-hidden="true" className={styles.count}>
                    {c.productCount}
                  </sup>
                </>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
