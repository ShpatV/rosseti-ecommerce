'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  adminApi,
  type AdminOrderSummary,
  type OrderStatus,
  type PaymentStatus,
} from '@/lib/admin-api';
import {
  formatDateTime,
  ORDER_GROUPS,
  PAYMENT_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_ORDER,
  STATUS_LABELS,
  type OrderGroup,
} from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { adminKeys, useAdminQuery, useDebounced } from '@/lib/admin-query';
import { Avatar } from './Avatar';
import { SearchField } from './ListParts';
import { TableSkeleton } from './TableSkeleton';
import { Message } from './Message';
import styles from './admin.module.css';

type Data = {
  items: AdminOrderSummary[];
  total: number;
  counts: Record<OrderStatus, number>;
  paymentCounts?: Record<PaymentStatus, number>;
};

const PAYMENT_TONE: Partial<Record<PaymentStatus, string>> = {
  FAILED: 'badgeOut',
  ATTEMPTING: 'badgeSHIPPED',
  PAID: 'badgeDELIVERED',
};

/** Orders inbox: "To ship" first, newest at the top. A payment link opens all orders with that payment. */
export function OrderList({ initialPayment }: { initialPayment?: PaymentStatus } = {}) {
  const [group, setGroup] = useState<OrderGroup | 'all'>(initialPayment ? 'all' : 'open');
  const [payment, setPayment] = useState<PaymentStatus | ''>(initialPayment ?? '');
  const [q, setQ] = useState('');
  const search = useDebounced(q.trim());
  const params = new URLSearchParams();
  if (group !== 'all') params.set('group', group);
  if (search) params.set('q', search);
  if (payment) params.set('payment', payment);
  const { data, isError, isFetching, isPlaceholderData } = useAdminQuery<Data>(
    adminKeys.orders(params.toString()),
    () => adminApi.listOrders(params),
  );
  const error = isError ? 'Could not load orders.' : undefined;

  const count = (statuses: OrderStatus[]) =>
    data ? statuses.reduce((n, s) => n + (data.counts[s] ?? 0), 0) : undefined;

  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Order status">
        {ORDER_GROUPS.map((g) => {
          const n = count(g.statuses);
          return (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={group === g.id}
              className={styles.tab}
              onClick={() => setGroup(g.id)}
            >
              {g.label}
              {n !== undefined ? ` (${n})` : ''}
            </button>
          );
        })}
      </div>
      <div className={styles.listBar}>
        <SearchField label="Search order number, name or phone" value={q} onChange={setQ} />
        <div>
          <label htmlFor="order-payment" className={styles.visuallyHidden}>
            Payment
          </label>
          <select
            id="order-payment"
            className={styles.input}
            value={payment}
            onChange={(e) => setPayment(e.target.value as PaymentStatus | '')}
          >
            <option value="">All payments</option>
            {PAYMENT_STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {PAYMENT_STATUS_LABELS[s]}
                {data?.paymentCounts ? ` (${data.paymentCounts[s] ?? 0})` : ''}
              </option>
            ))}
          </select>
        </div>
        {data && <p className={styles.listCount}>{data.total} orders</p>}
      </div>
      <Message>{error}</Message>
      {!data && !error && <TableSkeleton columns={6} />}
      {data && (
        <div
          className={`${styles.tableWrap} ${isFetching && isPlaceholderData ? styles.refreshing : ''}`}
        >
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>City</th>
                <th className={styles.num}>Items</th>
                <th className={styles.num}>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td data-label="Order">
                    <Link href={`/admin/orders/${o.id}`} className={styles.rowLink}>
                      {o.orderNumber}
                    </Link>
                  </td>
                  <td data-label="Date" className={styles.nowrap}>
                    {formatDateTime(o.createdAt)}
                  </td>
                  <td data-label="Customer">
                    <div className={styles.rowMain}>
                      <Avatar name={o.customerName} />
                      {o.customerName}
                    </div>
                  </td>
                  <td data-label="City">{o.shippingCity}</td>
                  <td data-label="Items" className={styles.num}>
                    {o.itemCount}
                  </td>
                  <td data-label="Total" className={styles.num}>
                    {formatPrice(o.totalCents)}
                  </td>
                  <td data-label="Payment">
                    <div className={styles.cellStack}>
                      <span>{PAYMENT_LABELS[o.paymentMethod]}</span>
                      {o.paymentStatus && (
                        <span
                          className={`${styles.badge} ${styles[PAYMENT_TONE[o.paymentStatus] ?? ''] ?? ''}`}
                        >
                          {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                        </span>
                      )}
                    </div>
                  </td>
                  <td data-label="Status" className={styles.cornerCell}>
                    <span className={`${styles.badge} ${styles[`badge${o.status}`] ?? ''}`}>
                      {STATUS_LABELS[o.status]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data.items.length === 0 && <p className={styles.muted}>No orders here.</p>}
        </div>
      )}
    </>
  );
}
