'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminApi } from '@/lib/admin-api';
import { formatDateTime, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { Avatar } from './Avatar';
import { Pager, SearchField } from './ListParts';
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
      <div className={styles.listBar}>
        <SearchField
          label="Search name, email or phone"
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
        />
        <label>
          <span className={styles.visuallyHidden}>Sort</span>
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
        {data && <p className={styles.listCount}>{data.total} customers</p>}
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={5} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>City</th>
                <th className={styles.num}>Orders</th>
                <th className={styles.num}>Spent</th>
                <th>Last order</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((c) => (
                <tr key={c.id}>
                  <td data-label="Name">
                    <div className={styles.rowMain}>
                      <Avatar name={c.name} />
                      <Link href={`/admin/customers/${c.id}`} className={styles.rowLink}>
                        {c.name}
                      </Link>
                    </div>
                  </td>
                  <td data-label="Email">{c.email}</td>
                  <td data-label="Phone">
                    {c.phone ? <a href={telHref(c.phone)}>{c.phone}</a> : '—'}
                  </td>
                  <td data-label="City">{c.city ?? '—'}</td>
                  <td data-label="Orders" className={styles.num}>
                    {c.orderCount}
                  </td>
                  <td data-label="Spent" className={styles.num}>
                    {formatPrice(c.spentCents)}
                  </td>
                  <td data-label="Last order">
                    {c.lastOrderAt ? formatDateTime(c.lastOrderAt) : '—'}
                  </td>
                  <td data-label="Joined">{formatDateTime(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className={styles.muted}>No customers found.</p>}
          <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}
    </>
  );
}
