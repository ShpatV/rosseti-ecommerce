'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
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
  const [data, setData] = useState<Data>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (group !== 'all') params.set('group', group);
      if (q.trim()) params.set('q', q.trim());
      if (payment) params.set('payment', payment);
      adminApi
        .listOrders(params)
        .then((d) => {
          setData(d);
          setError(undefined);
        })
        .catch(() => setError('Could not load orders.'));
    }, 250);
    return () => clearTimeout(t);
  }, [group, q, payment]);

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
      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Search order number, name or phone</span>
          <input
            type="search"
            className={styles.input}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <div className={styles.field}>
          <label htmlFor="order-payment">Payment</label>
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
      </div>
      {error && <p className={styles.error}>{error}</p>}
      {data && (
        <div className={styles.tableWrap}>
          <p className={styles.muted}>{data.total} orders</p>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Order</th>
                <th>Date</th>
                <th>Customer</th>
                <th>City</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link href={`/admin/orders/${o.id}`}>{o.orderNumber}</Link>
                  </td>
                  <td>{formatDateTime(o.createdAt)}</td>
                  <td>{o.customerName}</td>
                  <td>{o.shippingCity}</td>
                  <td>{o.itemCount}</td>
                  <td>{formatPrice(o.totalCents)}</td>
                  <td>
                    {PAYMENT_LABELS[o.paymentMethod]}
                    {o.paymentStatus && (
                      <>
                        <br />
                        <span
                          className={`${styles.badge} ${styles[PAYMENT_TONE[o.paymentStatus] ?? ''] ?? ''}`}
                        >
                          {PAYMENT_STATUS_LABELS[o.paymentStatus]}
                        </span>
                      </>
                    )}
                  </td>
                  <td>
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
