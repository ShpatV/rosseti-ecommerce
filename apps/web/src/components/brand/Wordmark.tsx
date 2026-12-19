import styles from './Wordmark.module.css';

/**
 * The ROSSETI wordmark, set in the brand's geometric typeface instead of a
 * bitmap, so it is pin-sharp at every size and on retina screens.
 * Swap for the official SVG logo when the vector file is available.
 */
export function Wordmark({
  variant = 'solid',
  className,
}: {
  variant?: 'solid' | 'spaced';
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label="Rosseti"
      className={`${styles.mark} ${styles[variant]} ${className ?? ''}`}
    >
      ROSSETI
    </span>
  );
}
