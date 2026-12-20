'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './admin.module.css';

const TABS = [
  { href: '/admin/settings', label: 'General' },
  { href: '/admin/settings/shop', label: 'Shop details' },
  { href: '/admin/settings/emails', label: 'Emails' },
  { href: '/admin/settings/invoices', label: 'Invoices' },
  { href: '/admin/settings/alerts', label: 'Alerts' },
  { href: '/admin/settings/team', label: 'Team' },
  { href: '/admin/settings/password', label: 'Your password' },
];

/** Sections of the settings builder, one page each so links and refresh keep the place. */
export function SettingsTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="Settings sections" className={styles.tabs}>
      {TABS.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          className={styles.tab}
          aria-current={pathname === t.href ? 'page' : undefined}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
