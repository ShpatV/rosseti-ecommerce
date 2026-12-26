import Link from 'next/link';
import type { CategoryNode, ProductSummary } from '@/lib/catalog';
import type { Locale } from '@/i18n/config';
import { format } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import { formatPrice } from '@/lib/money';
import { ProductCard } from '@/components/product/ProductCard';
import { Reveal } from '@/components/motion/Reveal';
import styles from './FeaturedCategory.module.css';

const MAX_PRODUCTS = 4;

/**
 * The shop's first category with its products and starting price, on the one
 * dark band of the page. A still grid: every product is in view at once.
 */
export function FeaturedCategory({
  category,
  products,
  fromCents,
  title,
  locale,
}: {
  category: CategoryNode;
  products: ProductSummary[];
  /** Lowest price in the category. */
  fromCents?: number | null;
  /** Heading from Admin > Homepage; default the category name. */
  title?: string | null;
  locale?: Locale;
}) {
  if (!products.length) return null;
  const { t, href } = translator(locale);
  return (
    <section aria-labelledby="featured-category" className={styles.band}>
      <div className={`container ${styles.inner}`}>
        <div className={styles.head}>
          <h2 id="featured-category">{title || category.name}</h2>
          {!!fromCents && <p>{format(t.home.pricesFrom, { price: formatPrice(fromCents) })}</p>}
          <Link href={href(`/shop/${category.slug}`)} className="btn btn-light">
            {format(t.nav.shopCategory, { name: category.name })}
          </Link>
        </div>
        <ul className={styles.grid}>
          {products.slice(0, MAX_PRODUCTS).map((p, i) => (
            <Reveal as="li" key={p.id} delay={i * 80}>
              <ProductCard
                locale={locale}
                product={{
                  slug: p.slug,
                  name: p.name,
                  priceCents: p.priceCents,
                  imageUrl: p.imageUrl ?? '/placeholder.svg',
                  hoverImageUrl: p.hoverImageUrl ?? undefined,
                  inStock: p.inStock,
                  colors: p.colors,
                }}
              />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
