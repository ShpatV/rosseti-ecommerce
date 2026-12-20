import type { CategoryNode } from '@/lib/catalog';
import styles from './CategoryMarquee.module.css';

/**
 * A slow ribbon of category names in italic serif on chocolate: a quiet,
 * editorial divider between the hero and the products. Decorative only (the
 * same categories are real links further down), so it is hidden from
 * assistive tech and stops for reduced motion.
 */
export function CategoryMarquee({ categories }: { categories: CategoryNode[] }) {
  if (!categories.length) return null;
  const names = categories.map((c) => c.name);
  // Repeat short lists so one run is wider than the screen.
  const run = Array.from({ length: Math.max(1, Math.ceil(8 / names.length)) }, () => names).flat();
  const half = (key: string) => (
    <ul className={styles.run} key={key}>
      {run.map((n, i) => (
        <li key={i}>{n}</li>
      ))}
    </ul>
  );
  return (
    <div className={styles.band} aria-hidden="true">
      <div className={styles.track}>{[half('a'), half('b')]}</div>
    </div>
  );
}
