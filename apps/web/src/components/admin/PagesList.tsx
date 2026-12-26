'use client';

import Link from 'next/link';
import { adminApi } from '@/lib/admin-api';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { TableSkeleton } from './TableSkeleton';
import { formatDateTime } from '@/lib/admin-orders';
import styles from './admin.module.css';

/** The shop's info pages, with whether each one is edited or still the built-in text. */
export function PagesList() {
  const { data: pages, isError } = useAdminQuery(adminKeys.pages, adminApi.listPages);

  if (isError && !pages) {
    return (
      <p role="alert" className={styles.error}>
        Could not load the pages.
      </p>
    );
  }
  if (!pages) return <TableSkeleton columns={4} />;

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
                <Link href={`/admin/pages/${p.slug}`} className={styles.rowLink}>
                  {p.titleEn}
                </Link>
              </td>
              <td data-label="Albanian title">{p.titleSq}</td>
              <td data-label="Status" className={styles.cornerCell}>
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
