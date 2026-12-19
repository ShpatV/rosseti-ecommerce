'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CategoryNode } from '@/lib/catalog';
import styles from './MobileMenu.module.css';

/** Slide-in menu for phones: categories, search and account. */
export function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // Close on navigation and on Escape; lock page scroll while open.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls="mobile-menu"
        aria-label={open ? 'Close menu' : 'Open menu'}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.bars} data-open={open} aria-hidden />
      </button>
      {/* Portaled to <body> so the panel sits under the sticky header, not inside it. */}
      {mounted &&
        createPortal(
          <div id="mobile-menu" className={styles.panel} data-open={open} hidden={!open}>
            <form action="/shop" role="search" className={styles.search}>
              <input type="search" name="q" aria-label="Search products" placeholder="Search" />
            </form>
            <nav aria-label="Categories">
              <ul className={styles.list}>
                <li>
                  <Link href="/shop?sort=newest">New in</Link>
                </li>
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/shop/${c.slug}`}>{c.name}</Link>
                  </li>
                ))}
                <li>
                  <Link href="/shop">All products</Link>
                </li>
              </ul>
            </nav>
            <ul className={styles.secondary}>
              <li>
                <Link href="/account">Account</Link>
              </li>
              <li>
                <a
                  href="https://www.instagram.com/rosseti.ks/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Instagram
                </a>
              </li>
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
