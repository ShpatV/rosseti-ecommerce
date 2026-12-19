'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { adminApi, type AdminOrderSummary, type OrderStatus } from '@/lib/admin-api';
import {
  formatDateTime,
  ORDER_GROUPS,
  PAYMENT_LABELS,
  STATUS_LABELS,
  type OrderGroup,
} from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import styles from './admin.module.css';

type Data = { items: AdminOrderSummary[]; total: number; counts: Record<OrderStatus, number> };

/** Orders inbox: "To ship" first, newest at the top. */
export function OrderList() {
  const [group, setGroup] = useState<OrderGroup | 'all'>('open');
  const [q, setQ] = useState('');
  const [data, setData] = useState<Data>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (group !== 'all') params.set('group', group);
      if (q.trim()) params.set('q', q.trim());
      adminApi
        .listOrders(params)
        .then((d) => {
          setData(d);
          setError(undefined);
        })
        .catch(() => setError('Could not load orders.'));
    }, 250);
    return () => clearTimeout(t);
  }, [group, q]);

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
                  <td>{PAYMENT_LABELS[o.paymentMethod]}</td>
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
