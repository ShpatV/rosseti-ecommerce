import Link from 'next/link';
import type { Banner } from '@/lib/banners';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';
import styles from './AnnouncementBar.module.css';

/** Thin bar above the header. Text and link are edited in Admin → Banners. */
export function AnnouncementBar({ banners, locale }: { banners: Banner[]; locale?: Locale }) {
  const { t, href } = translator(locale);
  const b = banners[0];
  const text = b?.title ?? t.footer.announcement;
  return (
    <div className={styles.bar}>
      {b?.ctaHref ? <Link href={href(b.ctaHref)}>{text}</Link> : text}
    </div>
  );
}
