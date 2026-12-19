import Image from 'next/image';
import Link from 'next/link';
import { formatPrice } from '@/lib/money';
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
}: {
  product: ProductCardData;
  priority?: boolean;
}) {
  return (
    <article className={styles.card}>
      <Link href={`/products/${product.slug}`} className={styles.link}>
        <div className={styles.media}>
          <Image
            src={product.imageUrl}
            alt={product.name}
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
          {!product.inStock && <span className={styles.badge}>Sold out</span>}
        </div>
        <h3 className={styles.name}>{product.name}</h3>
      </Link>
      <p className={styles.price}>{formatPrice(product.priceCents)}</p>
    </article>
  );
}
