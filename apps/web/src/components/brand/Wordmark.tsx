import { LOGO_SOLID, LOGO_SPACED } from './logo-paths';
import styles from './Wordmark.module.css';

/**
 * The ROSSETI logo as an outlined SVG (Jost Bold, like the original wordmark).
 * Vector paths, not a font or bitmap: pin-sharp at any size, no layout shift,
 * and it takes the text colour (currentColor) so it works on dark and light.
 * Standalone files for print/social live in public/brand/.
 * Replace logo-paths.ts when the official vector logo arrives.
 */
export function Wordmark({
  variant = 'solid',
  className,
}: {
  variant?: 'solid' | 'spaced';
  className?: string;
}) {
  const logo = variant === 'spaced' ? LOGO_SPACED : LOGO_SOLID;
  return (
    <svg
      role="img"
      aria-label="Rosseti"
      viewBox={logo.viewBox}
      className={`${styles.mark} ${styles[variant]} ${className ?? ''}`}
    >
      <title>Rosseti</title>
      <path fill="currentColor" d={logo.d} />
    </svg>
  );
}
