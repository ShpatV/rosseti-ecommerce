import Link from 'next/link';
import { formatPrice } from '@/lib/money';
import styles from './ProductCard.module.css';

export interface ProductCardData {
  slug: string;
  name: string;
  priceCents: number;
  imageUrl: string;
  inStock: boolean;
}

export function ProductCard({ product }: { product: ProductCardData }) {
  return (
    <article className={styles.card}>
      <Link href={`/products/${product.slug}`} className={styles.link}>
        <div className={styles.media}>
          {/* Swap to next/image + Cloudflare R2 loader once media is wired up. */}
          <img src={product.imageUrl} alt={product.name} loading="lazy" className={styles.img} />
          {!product.inStock && <span className={styles.badge}>Sold out</span>}
        </div>
        <h3 className={styles.name}>{product.name}</h3>
      </Link>
      <p className={styles.price}>{formatPrice(product.priceCents)}</p>
    </article>
  );
}
