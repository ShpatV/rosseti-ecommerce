'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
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
  const nav = useRef<HTMLElement>(null);
  // Phones: the tabs scroll sideways, so bring the current one into view.
  useEffect(() => {
    const tab = nav.current?.querySelector<HTMLElement>('[aria-current]');
    if (tab) nav.current!.scrollLeft = tab.offsetLeft - nav.current!.clientWidth / 3;
  }, [pathname]);
  return (
    <nav ref={nav} aria-label="Settings sections" className={styles.tabs}>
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
