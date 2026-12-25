'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatDateTime, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { TableSkeleton } from './TableSkeleton';
import { Message } from './Message';
import styles from './admin.module.css';

const SORTS = [
  { id: 'recent', label: 'Newest first' },
  { id: 'spend', label: 'Highest spend' },
  { id: 'orders', label: 'Most orders' },
] as const;

/** Everyone who has an account, with what they bought. Search covers name, email and phone. */
export function CustomerList() {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<(typeof SORTS)[number]['id']>('recent');
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());
  const params = new URLSearchParams({ sort, page: String(page) });
  if (search) params.set('q', search);
  const { data, isError, isFetching, isPlaceholderData } = useAdminQuery(
    adminKeys.customers(params.toString()),
    () => adminApi.listCustomers(params),
  );
  const error = isError ? 'Could not load customers.' : undefined;

  return (
    <>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Search name, email or phone</span>
          <input
            type="search"
            className={styles.input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label className={styles.field}>
          <span>Sort</span>
          <select
            className={styles.input}
            value={sort}
            onChange={(e) => {
              setSort(e.target.value as typeof sort);
              setPage(1);
            }}
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={5} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <p className={styles.tableCount}>{data.total} customers</p>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>City</th>
                <th>Orders</th>
                <th>Spent</th>
                <th>Last order</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td data-label="Name">
                    <Link href={`/admin/customers/${c.id}`}>{c.name}</Link>
                  </td>
                  <td data-label="Email">{c.email}</td>
                  <td data-label="Phone">
                    {c.phone ? <a href={telHref(c.phone)}>{c.phone}</a> : '—'}
                  </td>
                  <td data-label="City">{c.city ?? '—'}</td>
                  <td data-label="Orders">{c.orderCount}</td>
                  <td data-label="Spent">{formatPrice(c.spentCents)}</td>
                  <td data-label="Last order">
                    {c.lastOrderAt ? formatDateTime(c.lastOrderAt) : '—'}
                  </td>
                  <td data-label="Joined">{formatDateTime(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className={styles.muted}>No customers found.</p>}
          {data.totalPages > 1 && (
            <div className={styles.actions} style={{ marginTop: 'var(--space-4)' }}>
              <button
                type="button"
                className={styles.secondary}
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className={styles.muted}>
                Page {data.page} of {data.totalPages}
              </span>
              <button
                type="button"
                className={styles.secondary}
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
