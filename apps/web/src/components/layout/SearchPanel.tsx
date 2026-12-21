'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CategoryNode } from '@/lib/catalog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import styles from './SearchPanel.module.css';

/**
 * Search: an icon in the header that slides a drawer in from the right, with
 * one large field and the categories as shortcuts. Submits to the shop (?q=),
 * so the results page is shareable.
 */
export function SearchPanel({ categories }: { categories: CategoryNode[] }) {
  const { t, href } = useI18n();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLDivElement>(null);

  const close = () => {
    setOpen(false);
    toggle.current?.focus();
  };

  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab' || !drawer.current) return;
      // Keep Tab inside the drawer while it is open.
      const items = drawer.current.querySelectorAll<HTMLElement>('a[href], button, input');
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <button
        ref={toggle}
        type="button"
        className={styles.toggle}
        aria-label={t.nav.search}
        aria-expanded={open}
        aria-controls="search-panel"
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="search" />
      </button>
      {/* On <body>: above the sticky header, outside its stacking context. */}
      {mounted &&
        createPortal(
          <>
            <div
              className={styles.scrim}
              data-open={open || undefined}
              data-testid="search-scrim"
              aria-hidden
              onClick={close}
            />
            <div
              ref={drawer}
              id="search-panel"
              role="dialog"
              aria-modal="true"
              aria-label={t.nav.searchProducts}
              className={styles.drawer}
              data-open={open || undefined}
              inert={!open}
              aria-hidden={!open}
            >
              <form action={href('/shop')} role="search" className={styles.form}>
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
                  onClick={close}
                >
                  <Icon name="close" size={22} />
                </button>
              </form>
              {categories.length > 0 && (
                <div>
                  <p className={styles.label}>{t.nav.popular}</p>
                  <ul className={styles.categories}>
                    {categories.map((c) => (
                      <li key={c.slug}>
                        <Link href={href(`/shop/${c.slug}`)} onClick={() => setOpen(false)}>
                          <span className={styles.thumb}>
                            {c.imageUrl && (
                              <Image
                                src={c.imageUrl}
                                alt=""
                                fill
                                sizes="64px"
                                unoptimized={c.imageUrl.endsWith('.svg')}
                              />
                            )}
                          </span>
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
