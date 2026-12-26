'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { CategoryNode } from '@/lib/catalog';
import { pathKeeping } from '@/lib/filters';
import { useFilters } from './FilterProvider';
import styles from './CategoryBar.module.css';

/**
 * Phones: categories in a row above Filters and sort, so choosing what to look
 * at comes before narrowing it down. Computers list them beside the products.
 */
export function CategoryBar({
  categories,
  activeCategory,
}: {
  categories: CategoryNode[];
  activeCategory?: string;
}) {
  const { t, href } = useI18n();
  const { filters } = useFilters();
  if (!categories.length) return null;
  const top = categories.find(
    (c) => c.slug === activeCategory || c.children.some((s) => s.slug === activeCategory),
  );
  const linkFor = (slug: string) => pathKeeping(filters, href(slug ? `/shop/${slug}` : '/shop'));
  return (
    <nav aria-label={t.catalog.category} className={styles.bar}>
      <Row
        items={[{ slug: '', name: t.nav.shopAll }, ...categories]}
        current={top?.slug ?? ''}
        page={activeCategory ?? ''}
        linkFor={linkFor}
      />
      {top && top.children.length > 0 && (
        <Row
          items={top.children}
          current={activeCategory ?? ''}
          page={activeCategory ?? ''}
          linkFor={linkFor}
        />
      )}
    </nav>
  );
}

function Row(props: {
  items: { slug: string; name: string }[];
  /** Marked as chosen: the page itself, or the parent of a sub-category. */
  current: string;
  page: string;
  linkFor: (slug: string) => string;
}) {
  const row = useRef<HTMLUListElement>(null);
  // Bring the chosen one into view; only this row moves, never the page.
  useEffect(() => {
    const list = row.current;
    const chosen = list?.querySelector<HTMLElement>('[data-current]');
    if (!list || !chosen) return;
    list.scrollLeft = chosen.offsetLeft - (list.clientWidth - chosen.offsetWidth) / 2;
  }, [props.current]);
  return (
    <ul ref={row} className={styles.row}>
      {props.items.map((c) => (
        <li key={c.slug || 'all'}>
          <Link
            href={props.linkFor(c.slug)}
            className={styles.link}
            data-current={c.slug === props.current || undefined}
            aria-current={c.slug === props.page ? 'page' : undefined}
          >
            {c.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}
