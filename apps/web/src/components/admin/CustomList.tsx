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
import { Pager, SearchField } from './ListParts';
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
      <div className={styles.listBar}>
        <SearchField
          label="Search request number, name or phone"
          value={q}
          onChange={(v) => {
            setQ(v);
            setPage(1);
          }}
        />
        {data && (
          <p className={styles.listCount}>
            {data.total === 1 ? '1 request' : `${data.total} requests`}
          </p>
        )}
      </div>
      <Message>{isError && 'Could not load requests.'}</Message>
      {!data && !isError && <TableSkeleton columns={6} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Request</th>
                <th>Date</th>
                <th>Piece</th>
                <th>Customer</th>
                <th>Measurements</th>
                <th>Needed by</th>
                <th className={styles.num}>Price</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((r) => (
                <tr key={r.id}>
                  <td data-label="Request">
                    <Link href={`/admin/custom/${r.id}`} className={styles.rowLink}>
                      {r.requestNumber}
                    </Link>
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
                  <td data-label="Price" className={styles.num}>
                    {r.priceCents !== null
                      ? formatPrice(r.priceCents)
                      : r.estimateCents !== null
                        ? `~ ${formatPrice(r.estimateCents)}`
                        : 'To price'}
                  </td>
                  <td data-label="Status" className={styles.cornerCell}>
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
          {data.items.length === 0 && <p className={styles.muted}>No requests here.</p>}
          <Pager page={page} totalPages={data.totalPages} onPage={setPage} />
        </div>
      )}
    </>
  );
}
