import { Skeleton } from '@/components/ui/Skeleton';
import grid from './ProductGrid.module.css';
import styles from './ProductGridSkeleton.module.css';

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
