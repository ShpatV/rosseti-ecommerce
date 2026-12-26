'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { format } from '@/i18n/dictionaries';
import { stripLocale } from '@/i18n/paths';
import type { CategoryNode } from '@/lib/catalog';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import styles from './DesktopNav.module.css';

/** Pointer can cross the gap between a link and its panel without the panel closing. */
const CLOSE_GRACE_MS = 140;

/**
 * The desktop categories. Each category opens a panel (hover, or focus for
 * keyboard users) with its sub-categories and photo; the top link itself still
 * goes straight to the category.
 */
export function DesktopNav({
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
  const pathname = usePathname();
  const { path } = stripLocale(pathname ?? '/');
  const [open, setOpen] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const triggers = useRef(new Map<string, HTMLAnchorElement>());

  const cancelClose = () => clearTimeout(closeTimer.current);
  const show = (slug: string) => {
    cancelClose();
    setOpen(slug);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(null), CLOSE_GRACE_MS);
  };

  useEffect(() => setOpen(null), [pathname]);
  useEffect(() => cancelClose, []);

  /** "page" on the category itself, "true" inside one of its sub-categories. */
  const currentOf = (c: CategoryNode) => {
    if (path === `/shop/${c.slug}`) return 'page' as const;
    return c.children.some((child) => path === `/shop/${child.slug}`) || undefined;
  };

  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape' || !open) return;
    triggers.current.get(open)?.focus();
    setOpen(null);
  }

  return (
    <div className={styles.root}>
      <nav aria-label={t.nav.main} className={styles.nav} onKeyDown={onKeyDown}>
        <ul className={styles.list}>
          <li>
            <Link href={href('/shop?sort=newest')} className={styles.link}>
              {t.nav.newIn}
            </Link>
          </li>
          {categories.map((c) => {
            const isOpen = open === c.slug;
            const panelId = `nav-panel-${c.slug}`;
            return (
              <li
                key={c.slug}
                onMouseEnter={() => show(c.slug)}
                onMouseLeave={scheduleClose}
                onFocus={() => show(c.slug)}
                onBlur={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) scheduleClose();
                }}
              >
                <Link
                  href={href(`/shop/${c.slug}`)}
                  className={styles.link}
                  aria-current={currentOf(c)}
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  data-open={isOpen || undefined}
                  ref={(el) => {
                    if (el) triggers.current.set(c.slug, el);
                    else triggers.current.delete(c.slug);
                  }}
                >
                  {c.name}
                </Link>
                <div
                  id={panelId}
                  className={styles.panel}
                  data-open={isOpen || undefined}
                  // Closed panels are out of the tab order and the accessibility tree.
                  inert={!isOpen}
                  aria-hidden={!isOpen}
                >
                  <div className={styles.panelInner}>
                    <div className={styles.column}>
                      <p className={styles.heading}>{c.name}</p>
                      <ul className={styles.links}>
                        <li>
                          <Link href={href(`/shop/${c.slug}`)}>{t.nav.viewAll}</Link>
                        </li>
                        <li>
                          <Link href={href(`/shop/${c.slug}?sort=newest`)}>
                            {t.nav.newArrivals}
                          </Link>
                        </li>
                        {c.children.map((child) => (
                          <li key={child.slug}>
                            <Link href={href(`/shop/${child.slug}`)}>{child.name}</Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                    {c.imageUrl && (
                      <Link
                        href={href(`/shop/${c.slug}`)}
                        className={styles.feature}
                        tabIndex={-1}
                        aria-hidden
                      >
                        <span className={styles.photo}>
                          {/* Decorative: the link text beside it names the category. */}
                          <Image src={c.imageUrl} alt="" fill sizes="420px" />
                        </span>
                        <span className={styles.caption}>
                          {format(t.nav.shopCategory, { name: c.name })}
                          <Icon name="arrow" size={16} />
                        </span>
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
          {sale && (
            <li>
              <Link href={href('/shop?sale=true')} className={`${styles.link} ${styles.sale}`}>
                {t.sale.title}
              </Link>
            </li>
          )}
          {custom && (
            <li>
              <Link
                href={href('/custom')}
                className={styles.link}
                aria-current={path === '/custom' ? 'page' : undefined}
              >
                {t.custom.nav}
              </Link>
            </li>
          )}
          <li>
            <Link href={href('/shop')} className={styles.link}>
              {t.nav.shopAll}
            </Link>
          </li>
        </ul>
      </nav>
      {/* Dims the page under an open panel; purely visual, the pointer passes through. */}
      <div className={styles.scrim} data-open={open ? true : undefined} aria-hidden />
    </div>
  );
}
