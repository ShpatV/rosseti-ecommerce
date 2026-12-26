import styles from './Stars.module.css';

/** Five stars filled to the rating. Decorative: the number is always given as text. */
export function Stars({ rating }: { rating: number }) {
  return (
    <span
      aria-hidden
      className={styles.stars}
      style={
        { '--filled': `${(Math.min(5, Math.max(0, rating)) / 5) * 100}%` } as React.CSSProperties
      }
    >
      ★★★★★
    </span>
  );
}
