import { swatchBackground } from '@/lib/swatches';
import styles from './ColorSwatch.module.css';

/** Patterned names ("Prince of Wales") get a neutral woven texture instead of a guess. */
const UNKNOWN = 'repeating-linear-gradient(45deg, #cfc4b4 0 3px, #e9e1d4 3px 6px)';

/** A round colour dot. Decorative: the colour's name is always given as text or label. */
export function ColorSwatch({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}) {
  return (
    <span
      aria-hidden
      data-size={size}
      className={`${styles.swatch} ${className ?? ''}`}
      style={{ background: swatchBackground(name) ?? UNKNOWN }}
    />
  );
}
