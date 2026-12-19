/** Same shape as the real grid, so nothing jumps when products load (CLS 0). */
export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul
      aria-hidden
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
        gap: 'var(--space-6) var(--space-3)',
        listStyle: 'none',
        padding: 0,
      }}
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div style={{ aspectRatio: '3 / 4', background: 'var(--color-surface-muted)' }} />
          <div
            style={{
              height: 12,
              width: '70%',
              marginTop: 12,
              background: 'var(--color-surface-muted)',
            }}
          />
        </li>
      ))}
    </ul>
  );
}
