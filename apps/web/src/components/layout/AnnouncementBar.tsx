import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';

/** Thin bar above the header. Text and link are edited in Admin → Banners. */
export function AnnouncementBar({ banners, locale }: { banners: Banner[]; locale?: Locale }) {
  const { t, href } = translator(locale);
  const b = banners[0];
  const text = b?.title ?? t.footer.announcement;
  return (
    <div
      style={{
        background: 'var(--color-bar)',
        color: 'var(--color-on-dark)',
        textAlign: 'center',
        fontSize: '0.6875rem',
        fontWeight: 500,
        letterSpacing: 'var(--tracking-wide)',
        textTransform: 'uppercase',
        padding: '0.55rem var(--space-4)',
      }}
    >
      {b?.ctaHref ? (
        <Link href={href(b.ctaHref)} style={{ textDecoration: 'none' }}>
          {text}
        </Link>
      ) : (
        text
      )}
    </div>
  );
}
