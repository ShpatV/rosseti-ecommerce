import Link from 'next/link';
import type { Metadata } from 'next';
import { adminNav } from '@/lib/navigation';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(180px, 220px) 1fr',
        minHeight: '100vh',
      }}
    >
      <aside
        style={{
          borderRight: '1px solid var(--color-border)',
          padding: 'var(--space-6) var(--space-4)',
        }}
      >
        <p style={{ fontWeight: 600, letterSpacing: '0.3em' }}>ROSSETI</p>
        <nav aria-label="Admin">
          <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 'var(--space-2)' }}>
            {adminNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main id="main" style={{ padding: 'var(--space-6) var(--space-8)' }}>
        {children}
      </main>
    </div>
  );
}
