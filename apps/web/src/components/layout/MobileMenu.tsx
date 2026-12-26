'use client';

import { SavedLink } from '@/components/product/SavedLink';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CategoryNode } from '@/lib/catalog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { Icon } from '@/components/ui/Icon';
import { AccountLink } from './AccountLink';
import styles from './MobileMenu.module.css';

/** Slide-in menu for phones: categories, search and account. */
export function MobileMenu({
  categories,
  custom,
  sale,
}: {
  categories: CategoryNode[];
  /** Shows the custom-made section. */
  custom?: boolean;
  /** Something is on sale now: shows the Sale link. */
  sale?: boolean;
}) {
  const { t, href } = useI18n();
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
        aria-label={open ? t.nav.closeMenu : t.nav.openMenu}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={styles.bars} data-open={open} aria-hidden />
      </button>
      {/* Portaled to <body> so the panel sits under the sticky header, not inside it. */}
      {mounted &&
        createPortal(
          <div id="mobile-menu" className={styles.panel} data-open={open} hidden={!open}>
            <form action={href('/shop')} role="search" className={styles.search}>
              <Icon name="search" size={18} className={styles.searchIcon} />
              <input
                className="input"
                type="search"
                name="q"
                aria-label={t.nav.searchProducts}
                placeholder={t.nav.search}
              />
            </form>
            <nav aria-label={t.nav.categories}>
              <ul className={styles.list}>
                <li>
                  <Link href={href('/shop?sort=newest')}>{t.nav.newIn}</Link>
                </li>
                {sale && (
                  <li>
                    <Link href={href('/shop?sale=true')} className={styles.sale}>
                      {t.sale.title}
                    </Link>
                  </li>
                )}
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={href(`/shop/${c.slug}`)}>{c.name}</Link>
                  </li>
                ))}
                {custom && (
                  <li>
                    <Link href={href('/custom')}>{t.custom.nav}</Link>
                  </li>
                )}
                <li>
                  <Link href={href('/shop')}>{t.nav.allProducts}</Link>
                </li>
              </ul>
            </nav>
            <ul className={styles.secondary}>
              <li>
                <AccountLink withLabel />
              </li>
              <li>
                <SavedLink withLabel />
              </li>
              <li>
                <a
                  href="https://www.instagram.com/rosseti.ks/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.iconRow}
                >
                  <Icon name="instagram" />
                  Instagram
                </a>
              </li>
              <li>
                <LanguageSwitcher />
              </li>
            </ul>
          </div>,
          document.body,
        )}
    </>
  );
}
