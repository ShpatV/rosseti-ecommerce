import type { LucideIcon } from 'lucide-react';
import styles from './admin.module.css';

/** Espresso, unless the number is a warning. */
export type ChipTone = 'espresso' | 'amber' | 'red';

/** An icon on an espresso square, for the number tiles. */
export function IconChip({ icon: Icon, tone }: { icon: LucideIcon; tone: ChipTone }) {
  return (
    <span aria-hidden className={styles.chip} data-tone={tone}>
      <Icon size={18} strokeWidth={2} />
    </span>
  );
}
