'use client';

export default function StorefrontError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="container" style={{ padding: 'var(--space-16) 0', textAlign: 'center' }}>
      <h1 style={{ fontSize: 'var(--text-lg)' }}>Something went wrong</h1>
      <button type="button" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
