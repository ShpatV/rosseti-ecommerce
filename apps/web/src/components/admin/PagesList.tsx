'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adminApi, type AdminInfoPage } from '@/lib/admin-api';
import { formatDateTime } from '@/lib/admin-orders';
import styles from './admin.module.css';

/** The shop's info pages, with whether each one is edited or still the built-in text. */
export function PagesList() {
  const [pages, setPages] = useState<AdminInfoPage[] | null>();

  useEffect(() => {
    adminApi
      .listPages()
      .then(setPages)
      .catch(() => setPages(null));
  }, []);

  if (pages === null) {
    return (
      <p role="alert" className={styles.error}>
        Could not load the pages.
      </p>
    );
  }
  if (!pages) return <p className={styles.muted}>Loading…</p>;

  return (
    <div className={styles.tableWrap}>
      <table className={`${styles.table} ${styles.stackTable}`}>
        <thead>
          <tr>
            <th>Page</th>
            <th>Albanian title</th>
            <th>Status</th>
            <th>Last change</th>
          </tr>
        </thead>
        <tbody>
          {pages.map((p) => (
            <tr key={p.slug}>
              <td data-label="Page">
                <Link href={`/admin/pages/${p.slug}`}>{p.titleEn}</Link>
              </td>
              <td data-label="Albanian title">{p.titleSq}</td>
              <td data-label="Status">
                <span>
                  <span
                    className={`${styles.badge} ${p.published ? styles.badgeDELIVERED : styles.badgeCANCELLED}`}
                  >
                    {p.published ? 'Live' : 'Hidden'}
                  </span>
                </span>
              </td>
              <td data-label="Last change">
                {p.updatedAt ? formatDateTime(p.updatedAt) : 'Built-in text'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
