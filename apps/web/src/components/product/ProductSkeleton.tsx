'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import page from '@/app/[locale]/(storefront)/products/[slug]/page.module.css';
import styles from './ProductSkeleton.module.css';

/**
 * The product page while it loads: photo, title, price, colour swatches, sizes,
 * button and the info rows, each where the real one will land.
 */
export function ProductSkeleton() {
  const { t } = useI18n();
  return (
    <div
      className={`container ${page.layout}`}
      role="status"
      aria-busy="true"
      aria-label={t.product.loading}
    >
      <Skeleton ratio="3 / 4" className={styles.photo} />
      <div className={page.info}>
        <Skeleton height={12} width={72} />
        <Skeleton height={40} width="68%" />
        <Skeleton height={20} width={96} />
        <div className={styles.block}>
          <Skeleton height={12} width={56} />
          <div className={styles.row}>
            <Skeleton round width={40} height={40} />
            <Skeleton round width={40} height={40} />
          </div>
        </div>
        <div className={styles.block}>
          <Skeleton height={12} width={48} />
          <div className={styles.row}>
            {Array.from({ length: 5 }, (_, i) => (
              <Skeleton key={i} width={48} height={48} />
            ))}
          </div>
        </div>
        <Skeleton height={52} width="100%" style={{ marginTop: 'var(--space-6)' }} />
        <Skeleton height={12} width="55%" style={{ marginTop: 'var(--space-4)' }} />
        <ul className={styles.rows}>
          {[110, 90, 140].map((w, i) => (
            <li key={i}>
              <Skeleton height={12} width={w} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
