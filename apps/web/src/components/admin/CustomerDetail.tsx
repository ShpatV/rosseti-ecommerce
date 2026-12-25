'use client';

import Link from 'next/link';
import { Receipt, ShoppingBag, Wallet } from 'lucide-react';
import { adminKeys, useAdminQuery } from '@/lib/admin-query';
import { DetailSkeleton } from './TableSkeleton';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { formatDateTime, PAYMENT_LABELS, STATUS_LABELS, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { AdminHeader } from './AdminHeader';
import { StatTile } from './StatTile';
import charts from './charts.module.css';
import styles from './admin.module.css';

export function CustomerDetail({ id }: { id: string }) {
  const { data: customer, error: queryError } = useAdminQuery(adminKeys.customer(id), () =>
    adminApi.getCustomer(id),
  );
  const error =
    queryError && !customer
      ? queryError instanceof ApiError && queryError.status === 404
        ? 'Customer not found.'
        : 'Could not load customer.'
      : undefined;

  if (error) return <p className={styles.error}>{error}</p>;
  if (!customer) return <DetailSkeleton />;

  const address = [customer.address, customer.city].filter(Boolean).join(', ');

  return (
    <div className={styles.appear}>
      <AdminHeader
        back={{ href: '/admin/customers', label: 'All customers' }}
        title={customer.name}
      >
        Joined {formatDateTime(customer.createdAt)}
      </AdminHeader>

      <div className={charts.tiles}>
        <StatTile icon={ShoppingBag} label="Orders" value={String(customer.orderCount)} />
        <StatTile
          icon={Wallet}
          tone="teal"
          label="Total spent"
          value={formatPrice(customer.spentCents)}
        />
        <StatTile
          icon={Receipt}
          tone="orange"
          label="Average order"
          value={formatPrice(customer.averageOrderCents)}
        />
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
            <table className={`${styles.table} ${styles.stackTable}`}>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th className={styles.num}>Items</th>
                  <th className={styles.num}>Total</th>
                  <th>Payment</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {customer.orders.map((o) => (
                  <tr key={o.id}>
                    <td data-label="Order">
                      <Link href={`/admin/orders/${o.id}`} className={styles.rowLink}>
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td data-label="Date">{formatDateTime(o.createdAt)}</td>
                    <td data-label="Items" className={styles.num}>
                      {o.itemCount}
                    </td>
                    <td data-label="Total" className={styles.num}>
                      {formatPrice(o.totalCents)}
                    </td>
                    <td data-label="Payment">{PAYMENT_LABELS[o.paymentMethod]}</td>
                    <td data-label="Status" className={styles.cornerCell}>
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
    </div>
  );
}
