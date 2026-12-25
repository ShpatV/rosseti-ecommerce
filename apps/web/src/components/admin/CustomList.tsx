'use client';

import Link from 'next/link';
import { useState } from 'react';
import { getDictionary } from '@/i18n/dictionaries';
import { adminApi } from '@/lib/admin-api';
import {
  CUSTOM_STATUS_LABELS,
  CUSTOM_STATUS_TONE,
  CUSTOM_TABS,
  formatDay,
  MEASURED,
  type CustomGroup,
} from '@/lib/admin-custom';
import { formatDateTime } from '@/lib/admin-orders';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { formatPrice } from '@/lib/money';
import { TableSkeleton } from './TableSkeleton';
import { Message } from './Message';
import styles from './admin.module.css';

const c = getDictionary('en').custom;

/** Custom-made requests: the ones waiting for a price first. */
export function CustomList() {
  const [group, setGroup] = useState<CustomGroup>('review');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebounced(q.trim());
  const params = new URLSearchParams();
  if (group !== 'all') params.set('group', group);
  if (search) params.set('q', search);
  if (page > 1) params.set('page', String(page));
  const { data, isError, isFetching, isPlaceholderData } = useAdminQuery(
    adminKeys.custom(params.toString()),
    () => adminApi.listCustom(params),
  );

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Request status">
        {CUSTOM_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={group === t.id}
            className={styles.tab}
            onClick={() => {
              setGroup(t.id);
              setPage(1);
            }}
          >
            {t.label}
            {data ? ` (${t.statuses.reduce((n, s) => n + (data.counts[s] ?? 0), 0)})` : ''}
          </button>
        ))}
      </div>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Search request number, name or phone</span>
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
      </div>
      <Message>{isError && 'Could not load requests.'}</Message>
      {!data && !isError && <TableSkeleton columns={6} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <p className={styles.tableCount}>
            {data.total === 1 ? '1 request' : `${data.total} requests`}
          </p>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Request</th>
                <th>Date</th>
                <th>Piece</th>
                <th>Customer</th>
                <th>Measurements</th>
                <th>Needed by</th>
                <th>Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td data-label="Request">
                    <Link href={`/admin/custom/${r.id}`}>{r.requestNumber}</Link>
                  </td>
                  <td data-label="Date">{formatDateTime(r.createdAt)}</td>
                  <td data-label="Piece">
                    {c.garments[r.garment]}
                    {r.quantity > 1 ? ` × ${r.quantity}` : ''}
                  </td>
                  <td data-label="Customer">
                    <div className={styles.cellStack}>
                      <span>{r.customerName}</span>
                      <span className={styles.muted}>{r.customerPhone}</span>
                    </div>
                  </td>
                  <td data-label="Measurements">{MEASURED[r.measureMethod]}</td>
                  <td data-label="Needed by">{r.wantedBy ? formatDay(r.wantedBy) : '–'}</td>
                  <td data-label="Price">
                    {r.priceCents !== null
                      ? formatPrice(r.priceCents)
                      : r.estimateCents !== null
                        ? `~ ${formatPrice(r.estimateCents)}`
                        : 'To price'}
                  </td>
                  <td data-label="Status">
                    <span
                      className={`${styles.badge} ${styles[CUSTOM_STATUS_TONE[r.status]] ?? ''}`}
                    >
                      {CUSTOM_STATUS_LABELS[r.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && (
            <p className={styles.muted} style={{ padding: 'var(--space-4)', margin: 0 }}>
              No requests here.
            </p>
          )}
        </div>
      )}
      {data && data.totalPages > 1 && (
        <div className={styles.actions} style={{ marginTop: 'var(--space-4)' }}>
          <button
            type="button"
            className={styles.secondary}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span className={styles.muted}>
            Page {page} of {data.totalPages}
          </span>
          <button
            type="button"
            className={styles.secondary}
            disabled={page >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
