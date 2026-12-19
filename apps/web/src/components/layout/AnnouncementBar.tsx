import Link from 'next/link';
import type { Banner } from '@/lib/banners';

/** Thin bar above the header. Text and link are edited in Admin → Banners. */
export function AnnouncementBar({ banners }: { banners: Banner[] }) {
  const b = banners[0];
  const text = b?.title ?? 'Cash on delivery across Kosovo';
  return (
    <div
      style={{
        background: 'var(--color-ink)',
        color: 'var(--color-paper)',
        textAlign: 'center',
        fontSize: '0.6875rem',
        fontWeight: 500,
        letterSpacing: 'var(--tracking-wide)',
        textTransform: 'uppercase',
        padding: '0.55rem var(--space-4)',
      }}
    >
      {b?.ctaHref ? (
        <Link href={b.ctaHref} style={{ textDecoration: 'none' }}>
          {text}
        </Link>
      ) : (
        text
      )}
    </div>
  );
}
