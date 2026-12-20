import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { WishlistButton } from './WishlistButton';
import styles from './ProductCard.module.css';

export interface ProductCardData {
  slug: string;
  name: string;
  priceCents: number;
  imageUrl: string;
  hoverImageUrl?: string;
  inStock: boolean;
}

/** Grid columns: 2 on phones, 3 on tablets, 4 on desktop. */
const CARD_SIZES = '(min-width: 1200px) 25vw, (min-width: 768px) 33vw, 50vw';

export function ProductCard({
  product,
  priority = false,
  locale,
}: {
  product: ProductCardData;
  priority?: boolean;
  locale?: Locale;
}) {
  const { t, href } = translator(locale);
  return (
    <article className={styles.card}>
      <Link href={href(`/products/${product.slug}`)} className={styles.link}>
        <div className={styles.media}>
          <Image
            src={product.imageUrl}
            // The product name is already the link's text; repeating it in
            // alt makes screen readers say it twice (WCAG H2).
            alt=""
            fill
            sizes={CARD_SIZES}
            priority={priority}
            unoptimized={product.imageUrl.endsWith('.svg')}
            className={styles.img}
          />
          {/* Second photo fades in on hover (desktop). Decorative: same product. */}
          {product.hoverImageUrl && (
            <Image
              src={product.hoverImageUrl}
              alt=""
              fill
              sizes={CARD_SIZES}
              unoptimized={product.hoverImageUrl.endsWith('.svg')}
              className={`${styles.img} ${styles.hover}`}
            />
          )}
          {!product.inStock && <span className={styles.badge}>{t.product.soldOut}</span>}
        </div>
        <h3 className={styles.name}>{product.name}</h3>
      </Link>
      {/* Outside the link: a button may not sit inside an anchor. */}
      <WishlistButton slug={product.slug} name={product.name} variant="overlay" />
      <p className={styles.price}>{formatPrice(product.priceCents)}</p>
    </article>
  );
}
