import type { Locale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { formatPrice } from '@/lib/money';
import { salePercent } from '@/lib/sale';
import styles from './Price.module.css';

/**
 * A price; during a sale the new one stands out, with the old one crossed out beside it.
 * Screen readers hear which is which. Goes inside a paragraph or list item.
 */
export function Price({
  priceCents,
  wasPriceCents,
  locale = 'en',
  badge,
}: {
  priceCents: number;
  wasPriceCents?: number | null;
  locale?: Locale;
  /** Adds the "−20%" label after the prices. */
  badge?: boolean;
}) {
  if (!wasPriceCents || wasPriceCents <= priceCents) return <>{formatPrice(priceCents)}</>;
  const t = getDictionary(locale).sale;
  const percent = salePercent(priceCents, wasPriceCents);
  return (
    <span className={styles.price}>
      <span className="visually-hidden">{t.now} </span>
      <span className={styles.now}>{formatPrice(priceCents)}</span>
      <span className="visually-hidden">, {t.before} </span>
      <s className={styles.was}>{formatPrice(wasPriceCents)}</s>
      {badge && percent && <SaleBadge percent={percent} />}
    </span>
  );
}

export function SaleBadge({ percent, className }: { percent: number; className?: string }) {
  return <span className={`${styles.badge} ${className ?? ''}`}>−{percent}%</span>;
}
