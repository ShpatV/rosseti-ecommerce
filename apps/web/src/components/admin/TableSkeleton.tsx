import styles from './TableSkeleton.module.css';

/** Placeholder rows in the table's own frame while the first page of data loads. */
export function TableSkeleton({ rows = 6, columns = 4 }: { rows?: number; columns?: number }) {
  return (
    <div className={styles.wrap} role="status" aria-label="Loading">
      <div className={styles.head}>
        {Array.from({ length: columns }, (_, i) => (
          <span key={i} className={styles.bar} style={{ width: i === 0 ? '30%' : '12%' }} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className={styles.row} style={{ animationDelay: `${r * 60}ms` }}>
          {Array.from({ length: columns }, (_, i) => (
            <span
              key={i}
              className={styles.bar}
              style={{ width: i === 0 ? `${40 + ((r * 13) % 25)}%` : `${10 + ((r + i) % 3) * 4}%` }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

/** Placeholder cards for a detail page (order, customer, product) while it loads. */
export function DetailSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <div className={styles.detail} role="status" aria-label="Loading">
      {Array.from({ length: cards }, (_, c) => (
        <div key={c} className={styles.card}>
          <span className={styles.bar} style={{ width: '28%', height: 14 }} />
          {Array.from({ length: 4 }, (_, r) => (
            <span key={r} className={styles.bar} style={{ width: `${55 + ((r * 17) % 35)}%` }} />
          ))}
        </div>
      ))}
    </div>
  );
}
