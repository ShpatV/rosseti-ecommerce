'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon, type IconName } from './Icon';
import styles from './IconAction.module.css';

/**
 * Header link drawn as an icon (with an optional visible label) and a count
 * badge. The accessible name comes from `label`, which can include the count.
 */
export function IconAction({
  href,
  icon,
  label,
  text,
  count = 0,
  withLabel = false,
  className,
  prefetch,
}: {
  href: string;
  icon: IconName;
  /** Accessible name, e.g. "Bag, 3 items". */
  label: string;
  /** Visible text when `withLabel` is on. */
  text: string;
  count?: number;
  withLabel?: boolean;
  className?: string;
  prefetch?: boolean;
}) {
  const pathname = usePathname();
  const current = pathname === href;
  return (
    <Link
      href={href}
      prefetch={prefetch}
      aria-label={withLabel ? undefined : label}
      aria-current={current ? 'page' : undefined}
      title={withLabel ? undefined : text}
      className={`${styles.action} ${withLabel ? styles.labelled : ''} ${className ?? ''}`}
    >
      <Icon name={icon} />
      {withLabel && <span>{text}</span>}
      {count > 0 && (
        // Key on the count so the badge pops again when it changes.
        <span key={count} data-badge className={styles.badge} aria-hidden={!withLabel}>
          <span>{count > 99 ? '99+' : count}</span>
        </span>
      )}
    </Link>
  );
}
