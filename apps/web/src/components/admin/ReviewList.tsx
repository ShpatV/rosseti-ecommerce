'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminApi, type ReviewStatus } from '@/lib/admin-api';
import { formatDateTime } from '@/lib/admin-orders';
import { adminKeys, invalidateAdmin, useAdminQuery } from '@/lib/admin-query';
import { Pager } from './ListParts';
import { Message } from './Message';
import { TableSkeleton } from './TableSkeleton';
import { notify } from './Toaster';
import styles from './admin.module.css';

const TABS: [ReviewStatus, string][] = [
  ['PENDING', 'Waiting'],
  ['APPROVED', 'Shown'],
  ['HIDDEN', 'Hidden'],
];

/** Reviews from buyers: nothing shows in the shop until someone here approves it. */
export function ReviewList() {
  const [status, setStatus] = useState<ReviewStatus>('PENDING');
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ status, page: String(page) });
  const { data, isError } = useAdminQuery(adminKeys.reviews(params.toString()), () =>
    adminApi.listReviews(params),
  );

  async function set(id: string, next: 'APPROVED' | 'HIDDEN') {
    try {
      await adminApi.moderateReview(id, next);
      void invalidateAdmin('reviews');
      notify(
        next === 'APPROVED' ? 'The review now shows in the shop.' : 'The review is now hidden.',
      );
    } catch {
      notify('Could not save. Try again.', 'error');
    }
  }

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Review status">
        {TABS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            className={styles.tab}
            aria-selected={value === status}
            onClick={() => {
              setStatus(value);
              setPage(1);
            }}
          >
            {label}
            {data ? ` (${data.counts[value]})` : ''}
          </button>
        ))}
      </div>
      <Message>{isError ? 'Could not load reviews.' : undefined}</Message>
      {!data && !isError && <TableSkeleton columns={4} />}
      {data && data.items.length === 0 && (
        <p className={styles.muted}>
          {status === 'PENDING' ? 'No reviews are waiting.' : 'Nothing here.'}
        </p>
      )}
      {data?.items.map((r) => (
        <article key={r.id} className={styles.card} aria-label={`Review by ${r.authorName}`}>
          <p>
            <strong>{r.rating} of 5</strong> · {r.authorName} ·{' '}
            <Link href={`/admin/products/${r.product.id}`}>{r.product.name}</Link>{' '}
            <span className={styles.muted}>{formatDateTime(r.createdAt)}</span>
          </p>
          {r.body ? (
            <p style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{r.body}</p>
          ) : (
            <p className={styles.muted}>Stars only, no text.</p>
          )}
          <div className={styles.actions}>
            {r.status !== 'APPROVED' && (
              <button
                type="button"
                className={styles.primary}
                onClick={() => set(r.id, 'APPROVED')}
              >
                Show in the shop
              </button>
            )}
            {r.status !== 'HIDDEN' && (
              <button
                type="button"
                className={styles.secondary}
                onClick={() => set(r.id, 'HIDDEN')}
              >
                Hide
              </button>
            )}
          </div>
        </article>
      ))}
      {data && <Pager page={data.page} totalPages={data.totalPages} onPage={setPage} />}
    </>
  );
}
