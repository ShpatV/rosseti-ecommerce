import { Minus, TrendingDown, TrendingUp } from 'lucide-react';
import { deltaPercent } from '@/lib/reports';
import styles from './charts.module.css';

/** Label, value and optional change against the previous period. */
export function StatTile(props: {
  label: string;
  value: string;
  current?: number;
  previous?: number;
  /** For costs (e.g. cancellations) a rise is bad. */
  upIsGood?: boolean;
}) {
  const delta =
    props.current !== undefined && props.previous !== undefined
      ? deltaPercent(props.current, props.previous)
      : undefined;
  const good = delta !== null && delta !== undefined && delta > 0 === (props.upIsGood ?? true);
  const tone = delta === null || delta === 0 ? styles.flat : good ? styles.up : styles.down;
  const Trend = !delta ? Minus : delta > 0 ? TrendingUp : TrendingDown;
  return (
    <div role="group" aria-label={props.label} className={styles.tile}>
      <span className={styles.tileLabel}>{props.label}</span>
      <span className={styles.tileValue}>{props.value}</span>
      {delta !== undefined && (
        <span className={styles.deltaRow}>
          <span className={`${styles.delta} ${tone}`}>
            <Trend size={13} strokeWidth={2} aria-hidden />
            {delta === null ? 'New' : `${delta > 0 ? '+' : ''}${delta}%`}
          </span>
          <span className={styles.deltaNote}>
            {delta === null ? 'No earlier data' : 'vs previous period'}
          </span>
        </span>
      )}
    </div>
  );
}
