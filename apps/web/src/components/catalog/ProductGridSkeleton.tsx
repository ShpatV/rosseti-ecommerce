'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { Skeleton } from '@/components/ui/Skeleton';
import grid from './ProductGrid.module.css';
import styles from './CatalogSkeleton.module.css';

/** Same grid and card shape as the real product grid, so nothing jumps (CLS 0). */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className={grid.grid} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={styles.card}>
          <Skeleton ratio="3 / 4" />
          <Skeleton height={12} width="72%" style={{ marginTop: 14 }} />
          <Skeleton height={12} width="28%" style={{ marginTop: 10 }} />
        </li>
      ))}
    </ul>
  );
}

/** The whole catalog page while it loads: heading, filters and grid in their real places. */
export function CatalogSkeleton() {
  const { t } = useI18n();
  return (
    <div className="container" role="status" aria-busy="true" aria-label={t.catalog.loading}>
      <div className={styles.intro}>
        <Skeleton height={12} width={64} />
        <Skeleton height={44} width="min(320px, 70%)" style={{ marginTop: 14 }} />
      </div>
      <div className={styles.layout}>
        <aside className={styles.filters}>
          <Skeleton height={12} width={56} />
          <Skeleton height={44} width="80%" style={{ marginTop: 12 }} />
          {[5, 5, 4].map((rows, g) => (
            <div key={g} className={styles.group}>
              <Skeleton height={12} width={90} />
              <div className={styles.pills}>
                {Array.from({ length: rows }, (_, i) => (
                  <Skeleton key={i} width={52} height={40} />
                ))}
              </div>
            </div>
          ))}
        </aside>
        <div className={styles.mobileBar}>
          <Skeleton height={44} />
        </div>
        <div>
          <Skeleton height={12} width={96} style={{ marginBottom: 'var(--space-4)' }} />
          <ProductGridSkeleton />
        </div>
      </div>
    </div>
  );
}
