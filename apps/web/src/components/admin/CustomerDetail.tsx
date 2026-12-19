'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type AdminCustomer } from '@/lib/admin-api';
import { formatDateTime, PAYMENT_LABELS, STATUS_LABELS, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { StatTile } from './StatTile';
import charts from './charts.module.css';
import styles from './admin.module.css';

export function CustomerDetail({ id }: { id: string }) {
  const [customer, setCustomer] = useState<AdminCustomer>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    adminApi
      .getCustomer(id)
      .then(setCustomer)
      .catch((e) =>
        setError(
          e instanceof ApiError && e.status === 404
            ? 'Customer not found.'
            : 'Could not load customer.',
        ),
      );
  }, [id]);

  if (error) return <p className={styles.error}>{error}</p>;
  if (!customer) return <p className={styles.muted}>Loading…</p>;

  const address = [customer.address, customer.city].filter(Boolean).join(', ');

  return (
    <>
      <p>
        <Link href="/admin/customers">← All customers</Link>
      </p>
      <div className={styles.toolbar} style={{ alignItems: 'center' }}>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl)' }}>{customer.name}</h1>
        <span className={styles.muted}>Joined {formatDateTime(customer.createdAt)}</span>
      </div>

      <div className={charts.tiles}>
        <StatTile label="Orders" value={String(customer.orderCount)} />
        <StatTile label="Total spent" value={formatPrice(customer.spentCents)} />
        <StatTile label="Average order" value={formatPrice(customer.averageOrderCents)} />
      </div>

      <section className={styles.card}>
        <h2>Contact</h2>
        <dl className={styles.dl}>
          <dt>Email</dt>
          <dd>
            <a href={`mailto:${customer.email}`}>{customer.email}</a>
          </dd>
          <dt>Phone</dt>
          <dd>{customer.phone ? <a href={telHref(customer.phone)}>{customer.phone}</a> : '—'}</dd>
          <dt>Address</dt>
          <dd>{address || '—'}</dd>
          <dt>Last sign-in</dt>
          <dd>{customer.lastLoginAt ? formatDateTime(customer.lastLoginAt) : '—'}</dd>
        </dl>
      </section>

      <section className={styles.card}>
        <h2>Orders</h2>
        {customer.orders.length === 0 ? (
          <p className={styles.muted}>No orders yet.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <Link href={`/admin/orders/${o.id}`}>{o.orderNumber}</Link>
                    </td>
                    <td>{formatDateTime(o.createdAt)}</td>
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
          </div>
        )}
      </section>
    </>
  );
}
