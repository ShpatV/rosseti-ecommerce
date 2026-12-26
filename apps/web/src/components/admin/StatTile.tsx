import { Minus, TrendingDown, TrendingUp, type LucideIcon } from 'lucide-react';
import { deltaPercent } from '@/lib/reports';
import { IconChip, type ChipTone } from './IconChip';
import styles from './charts.module.css';

/** The shape of the period, without numbers: those are in the chart below. */
function Sparkline({ values }: { values: number[] }) {
  const top = Math.max(1, ...values);
  const points = values
    .map((v, i) => `${(i / (values.length - 1)) * 100},${27 - (v / top) * 24}`)
    .join(' ');
  return (
    <svg className={styles.spark} viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden>
      <polygon points={`0,30 ${points} 100,30`} />
      <polyline points={points} />
    </svg>
  );
}

/** Label, value and optional change against the previous period. */
export function StatTile(props: {
  label: string;
  value: string;
  current?: number;
  previous?: number;
  /** For costs (e.g. cancellations) a rise is bad. */
  upIsGood?: boolean;
  icon?: LucideIcon;
  tone?: ChipTone;
  /** One value per day, drawn as a small line. */
  trend?: number[];
  /** The one number the page leads with. */
  lead?: boolean;
}) {
  const delta =
    props.current !== undefined && props.previous !== undefined
      ? deltaPercent(props.current, props.previous)
      : undefined;
  const good = delta !== null && delta !== undefined && delta > 0 === (props.upIsGood ?? true);
  const tone = delta === null || delta === 0 ? styles.flat : good ? styles.up : styles.down;
  const Trend = !delta ? Minus : delta > 0 ? TrendingUp : TrendingDown;
  return (
    <div
      role="group"
      aria-label={props.label}
      className={`${styles.tile} ${props.lead ? styles.lead : ''}`}
    >
      <span className={styles.tileTop}>
        <span className={styles.tileLabel}>{props.label}</span>
        {props.icon && <IconChip icon={props.icon} tone={props.tone ?? 'espresso'} />}
      </span>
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
      {props.trend && props.trend.length > 1 && <Sparkline values={props.trend} />}
    </div>
  );
}
