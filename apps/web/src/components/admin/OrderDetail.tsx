'use client';

import Link from 'next/link';
import { useState } from 'react';
import { adminKeys, adminQueryClient, useAdminQuery } from '@/lib/admin-query';
import { DetailSkeleton } from './TableSkeleton';
import { ApiError } from '@/lib/api';
import { adminApi, type AdminOrder, type OrderStatus } from '@/lib/admin-api';
import { ACTION_LABELS, formatDateTime, STATUS_LABELS, telHref } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { FileText } from 'lucide-react';
import { AdminHeader } from './AdminHeader';
import { useStaff } from './AdminShell';
import { PaymentPanel } from './PaymentPanel';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter } from './Message';
import styles from './admin.module.css';

/** One order: who, where, what, and the next steps staff can take. */
export function OrderDetail({ id }: { id: string }) {
  const { data: order, error: queryError } = useAdminQuery(adminKeys.order(id), () =>
    adminApi.getOrder(id),
  );
  const setOrder = (next: AdminOrder) =>
    adminQueryClient().setQueryData<AdminOrder>(adminKeys.order(id), next);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const staff = useStaff();

  const loadError =
    queryError && !order
      ? queryError instanceof ApiError && queryError.status === 404
        ? 'Order not found.'
        : 'Could not load order.'
      : undefined;

  if (loadError) return <p className={styles.error}>{loadError}</p>;
  if (!order) return <DetailSkeleton />;

  async function move(status: OrderStatus) {
    setBusy(true);
    setError(undefined);
    try {
      setOrder(await adminApi.changeOrderStatus(id, status, note.trim() || undefined));
      setNote('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not update the order.');
    } finally {
      setBusy(false);
    }
  }

  const forward = order.nextStatuses.filter((s) => s !== 'CANCELLED');
  const canCancel = order.nextStatuses.includes('CANCELLED');

  return (
    <div className={styles.appear}>
      <AdminHeader
        back={{ href: '/admin/orders', label: 'All orders' }}
        title={`Order ${order.orderNumber}`}
        badge={
          <span className={`${styles.badge} ${styles[`badge${order.status}`] ?? ''}`}>
            {STATUS_LABELS[order.status]}
          </span>
        }
        actions={
          <Link href={`/admin/orders/${order.id}/invoice`} className={styles.secondary}>
            <FileText size={16} aria-hidden />
            Invoice
          </Link>
        }
      >
        {formatDateTime(order.createdAt)}
      </AdminHeader>

      {order.nextStatuses.length > 0 && (
        <section className={styles.card} aria-label="Next step">
          <label className={styles.field}>
            <span>Note (optional, e.g. courier and tracking number)</span>
            <input
              className={styles.input}
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
          <FormFooter error={error}>
            {forward.map((s) => (
              <button
                key={s}
                type="button"
                className={styles.primary}
                disabled={busy}
                onClick={() => move(s)}
              >
                {ACTION_LABELS[s]}
              </button>
            ))}
            {canCancel && (
              <ConfirmButton
                title={`Cancel order ${order.orderNumber}?`}
                text="The items go back into stock. This cannot be undone."
                confirm="Yes, cancel and restock"
                keep="Keep order"
                disabled={busy}
                onConfirm={() => move('CANCELLED')}
              >
                {ACTION_LABELS.CANCELLED}
              </ConfirmButton>
            )}
          </FormFooter>
        </section>
      )}

      <PaymentPanel order={order} isAdmin={staff?.role === 'ADMIN'} onChange={setOrder} />

      <div className={styles.grid2}>
        <section className={styles.card}>
          <h2>Customer</h2>
          <dl className={styles.dl}>
            <dt>Name</dt>
            <dd>{order.customerName}</dd>
            <dt>Phone</dt>
            <dd>
              <a href={telHref(order.customerPhone)}>{order.customerPhone}</a>
            </dd>
            {order.customerEmail && (
              <>
                <dt>Email</dt>
                <dd>
                  <a href={`mailto:${order.customerEmail}`}>{order.customerEmail}</a>
                </dd>
              </>
            )}
            <dt>Address</dt>
            <dd>
              {order.shippingAddress}, {order.shippingCity}
            </dd>
          </dl>
        </section>

        <section className={styles.card}>
          <h2>History</h2>
          <ol className={styles.timeline}>
            <li>
              <strong>Placed</strong> · {formatDateTime(order.createdAt)}
            </li>
            {order.history.map((h, i) => (
              <li key={i}>
                <strong>{h.to ? STATUS_LABELS[h.to] : 'Changed'}</strong> · {formatDateTime(h.at)}
                {h.actor && <span className={styles.muted}> by {h.actor}</span>}
                {h.note && <div>{h.note}</div>}
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className={styles.card}>
        <h2>Items</h2>
        <div className={styles.tableWrap}>
          <table className={`${styles.table} ${styles.stackTable}`}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Size / colour</th>
                <th className={styles.num}>Qty</th>
                <th className={styles.num}>Price</th>
                <th className={styles.num}>Line total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((i) => (
                <tr key={i.id}>
                  <td data-label="Product">
                    <div className={styles.rowText}>
                      <strong>{i.productName}</strong>
                      <span className={styles.sub}>{i.sku}</span>
                    </div>
                  </td>
                  <td data-label="Size / colour">
                    {i.size} · {i.color}
                  </td>
                  <td data-label="Qty" className={styles.num}>
                    {i.quantity}
                  </td>
                  <td data-label="Price" className={styles.num}>
                    {formatPrice(i.unitPriceCents)}
                  </td>
                  <td data-label="Line total" className={styles.num}>
                    {formatPrice(i.unitPriceCents * i.quantity)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl className={`${styles.dl} ${styles.totals}`}>
          <dt>Subtotal</dt>
          <dd>{formatPrice(order.subtotalCents)}</dd>
          {order.discountCents > 0 && (
            <>
              <dt>Discount{order.promotionCode ? ` (${order.promotionCode})` : ''}</dt>
              <dd>−{formatPrice(order.discountCents)}</dd>
            </>
          )}
          <dt>Delivery</dt>
          <dd>{order.deliveryCents ? formatPrice(order.deliveryCents) : 'Free'}</dd>
          <dt>
            <strong>Total</strong>
          </dt>
          <dd>
            <strong>{formatPrice(order.totalCents)}</strong>
          </dd>
        </dl>
      </section>
    </div>
  );
}
