'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { PageIntro } from '@/components/layout/PageIntro';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { format } from '@/i18n/dictionaries';
import { accountApi, formatOrderDate, hasInvoice, type CustomerOrder } from '@/lib/account';
import { colorName } from '@/lib/color-names';
import { localName } from '@/lib/localized';
import { formatPrice } from '@/lib/money';
import styles from './account.module.css';

export function AccountOrderDetail({ id }: { id: string }) {
  const { t, href, locale } = useI18n();
  const [order, setOrder] = useState<CustomerOrder | null>();

  useEffect(() => {
    accountApi
      .order(id)
      .then(setOrder)
      .catch(() => setOrder(null));
  }, [id]);

  if (order === undefined) return <div className={styles.placeholder} aria-hidden />;
  if (order === null) {
    return (
      <div className={styles.form}>
        <p>{t.account.notFound}</p>
        <Link href={href('/account/orders')} className={styles.link}>
          {t.account.allOrders}
        </Link>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <PageIntro eyebrow={t.account.orders} title={order.orderNumber}>
        <p className={styles.hint}>
          {format(t.account.placed, { date: formatOrderDate(order.createdAt, locale) })} ·{' '}
          <span className={styles.status} data-status={order.status}>
            {t.account.status[order.status]}
          </span>
        </p>
        {hasInvoice(order.status) && (
          <p>
            <Link
              href={href(`/account/orders/${order.id}/invoice`)}
              className={styles.link}
              prefetch={false}
            >
              {t.account.invoice}
            </Link>
          </p>
        )}
      </PageIntro>
      <div className={styles.overview}>
        <section>
          <ul className={styles.orders}>
            {order.items.map((i) => (
              <li key={i.id} className={styles.order}>
                <div>
                  <strong>{localName(i.productName, i.productNameSq, locale)}</strong>
                  <p className={styles.hint}>
                    {i.size} · {colorName(i.color, locale)} × {i.quantity}
                  </p>
                </div>
                <span />
                <span className={styles.total}>{formatPrice(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <Link href={href('/account/orders')} className={styles.link}>
            ← {t.account.allOrders}
          </Link>
        </section>
        <section>
          <OrderSummary
            subtotalCents={order.subtotalCents}
            discountCents={order.discountCents}
            deliveryCents={order.deliveryCents}
            totalCents={order.totalCents}
          />
          <p className={styles.hint} style={{ marginTop: 'var(--space-4)' }}>
            {t.account.deliverTo}: {order.shippingAddress}, {order.shippingCity}
          </p>
          <p className={styles.hint}>
            {order.paymentMethod === 'COD' ? t.checkout.cod : t.checkout.card}
          </p>
        </section>
      </div>
    </div>
  );
}
