import Image from 'next/image';
import Link from 'next/link';
import { colorName } from '@/lib/color-names';
import { salePercent } from '@/lib/sale';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import { format } from '@/i18n/dictionaries';
import { ColorSwatch } from '@/components/ui/ColorSwatch';
import { Price, SaleBadge } from './Price';
import { WishlistButton } from './WishlistButton';
import styles from './ProductCard.module.css';

export interface ProductCardData {
  slug: string;
  name: string;
  priceCents: number;
  /** The regular price while on sale. */
  wasPriceCents?: number | null;
  isNew?: boolean;
  imageUrl: string;
  hoverImageUrl?: string;
  inStock: boolean;
  /** Colours it comes in: shown as small swatches under the price. */
  colors?: string[];
}

const MAX_DOTS = 4;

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
  const percent = salePercent(product.priceCents, product.wasPriceCents);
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
          {/* One label at most: a reduction says more than "new". */}
          {percent ? (
            <SaleBadge percent={percent} className={styles.flag} />
          ) : (
            product.isNew && (
              <span className={`${styles.badge} ${styles.flag}`}>{t.product.new}</span>
            )
          )}
          {!product.inStock && <span className={styles.badge}>{t.product.soldOut}</span>}
        </div>
        <h3 className={styles.name}>{product.name}</h3>
      </Link>
      {/* Outside the link: a button may not sit inside an anchor. */}
      <WishlistButton slug={product.slug} name={product.name} variant="overlay" />
      <p className={styles.price}>
        <Price
          priceCents={product.priceCents}
          wasPriceCents={product.wasPriceCents}
          locale={locale}
        />
      </p>
      {product.colors && product.colors.length > 1 && (
        <p className={styles.colors}>
          <span className="visually-hidden">
            {format(t.product.colorsLabel, {
              list: product.colors.map((c) => colorName(c, locale ?? 'en')).join(', '),
            })}
          </span>
          {product.colors.slice(0, MAX_DOTS).map((c) => (
            <ColorSwatch key={c} name={c} size="xs" />
          ))}
          {product.colors.length > MAX_DOTS && (
            <span aria-hidden className={styles.more}>
              {format(t.product.moreColors, { count: product.colors.length - MAX_DOTS })}
            </span>
          )}
        </p>
      )}
    </article>
  );
}
