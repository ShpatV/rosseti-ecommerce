import type { LucideIcon } from 'lucide-react';
import styles from './admin.module.css';

export type ChipTone = 'indigo' | 'sky' | 'teal' | 'amber' | 'orange' | 'pink' | 'violet' | 'red';

/** An icon on a coloured square, for the number tiles. */
export function IconChip({ icon: Icon, tone }: { icon: LucideIcon; tone: ChipTone }) {
  return (
    <span aria-hidden className={styles.chip} data-tone={tone}>
      <Icon size={18} strokeWidth={2} />
    </span>
  );
}
