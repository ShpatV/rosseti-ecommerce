'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import type { CategoryNode } from '@/lib/catalog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import styles from './SearchPanel.module.css';

/**
 * Desktop search: a quiet "Search" control in the header that drops a
 * full-width field with category shortcuts. Submits to the shop (?q=), so it
 * works without JavaScript once open and the results page is shareable.
 */
export function SearchPanel({ categories }: { categories: CategoryNode[] }) {
  const { t, href } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) toggle.current?.focus();
  };

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="search-panel"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="search" size={18} />
        <span>{t.nav.search}</span>
      </button>
      <div
        id="search-panel"
        className={styles.panel}
        data-open={open || undefined}
        inert={!open}
        aria-hidden={!open}
      >
        <div className={styles.inner}>
          <form action={href('/shop')} role="search" className={styles.form}>
            <Icon name="search" size={22} className={styles.icon} />
            <input
              ref={input}
              type="search"
              name="q"
              aria-label={t.nav.searchProducts}
              placeholder={t.nav.searchPlaceholder}
              autoComplete="off"
              enterKeyHint="search"
            />
            <button
              type="button"
              className={styles.close}
              aria-label={t.nav.closeSearch}
              onClick={() => close()}
            >
              <Icon name="close" size={20} />
            </button>
          </form>
          {categories.length > 0 && (
            <div className={styles.popular}>
              <p className={styles.label}>{t.nav.popular}</p>
              <ul>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={href(`/shop/${c.slug}`)}>{c.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
      <div
        className={styles.scrim}
        data-open={open || undefined}
        aria-hidden
        onClick={() => close(false)}
      />
    </>
  );
}
