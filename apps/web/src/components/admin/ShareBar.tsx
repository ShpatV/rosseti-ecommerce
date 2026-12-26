import styles from './charts.module.css';

export interface Share {
  key: string;
  name: string;
  value: number;
  color: string;
}

/** One whole split into parts; the table under it carries the same names and amounts. */
export function ShareBar({ shares }: { shares: Share[] }) {
  const total = shares.reduce((n, s) => n + s.value, 0);
  if (total === 0) return null;
  const parts = shares
    .filter((s) => s.value > 0)
    .map((s) => ({ ...s, percent: Math.round((s.value / total) * 100) }));
  return (
    <div
      role="img"
      aria-label={parts.map((p) => `${p.name} ${p.percent}%`).join(', ')}
      className={styles.shares}
    >
      {parts.map((p) => (
        <span
          key={p.key}
          title={`${p.name}: ${p.percent}%`}
          style={{ flexGrow: p.value, background: p.color }}
        >
          {p.percent >= 12 && `${p.percent}%`}
        </span>
      ))}
    </div>
  );
}
