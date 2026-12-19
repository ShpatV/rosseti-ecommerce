'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adminApi, type AdminCustomerSummary, type Paged } from '@/lib/admin-api';
import { formatDateTime, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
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
  const [data, setData] = useState<Paged<AdminCustomerSummary>>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams({ sort, page: String(page) });
      if (q.trim()) params.set('q', q.trim());
      adminApi
        .listCustomers(params)
        .then((d) => {
          setData(d);
          setError(undefined);
        })
        .catch(() => setError('Could not load customers.'));
    }, 250);
    return () => clearTimeout(t);
  }, [q, sort, page]);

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
      {error && <p className={styles.error}>{error}</p>}
      {data && (
        <div className={styles.tableWrap}>
          <p className={styles.muted}>{data.total} customers</p>
          <table className={styles.table}>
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
                  <td>
                    <Link href={`/admin/customers/${c.id}`}>{c.name}</Link>
                  </td>
                  <td>{c.email}</td>
                  <td>{c.phone ? <a href={telHref(c.phone)}>{c.phone}</a> : '—'}</td>
                  <td>{c.city ?? '—'}</td>
                  <td>{c.orderCount}</td>
                  <td>{formatPrice(c.spentCents)}</td>
                  <td>{c.lastOrderAt ? formatDateTime(c.lastOrderAt) : '—'}</td>
                  <td>{formatDateTime(c.createdAt)}</td>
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
