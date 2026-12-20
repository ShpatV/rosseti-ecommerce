import type { CSSProperties } from 'react';
import styles from './Skeleton.module.css';

/**
 * A placeholder block with a slow, warm sheen. Size it to the real content so
 * nothing moves when the page arrives. Decorative: wrap groups in an element
 * that carries aria-busy and a label.
 */
export function Skeleton({
  width,
  height,
  ratio,
  round,
  className,
  style,
}: {
  width?: CSSProperties['width'];
  height?: CSSProperties['height'];
  /** CSS aspect-ratio, e.g. "3 / 4" for product photos. */
  ratio?: string;
  /** Circle (swatches, avatars). */
  round?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={`${styles.skeleton} ${className ?? ''}`}
      data-round={round || undefined}
      style={{ width, height, aspectRatio: ratio, ...style }}
    />
  );
}
