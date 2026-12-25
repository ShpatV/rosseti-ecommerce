'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { LAST_ORDER_KEY, type PlacedOrder } from '@/lib/checkout';
import styles from './CheckoutForm.module.css';

/** Thank-you page. Reads the order the checkout just placed (this tab only). */
export function OrderConfirmation() {
  const { t, href } = useI18n();
  const [order, setOrder] = useState<PlacedOrder | null>();

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(LAST_ORDER_KEY);
      setOrder(raw ? (JSON.parse(raw) as PlacedOrder) : null);
    } catch {
      setOrder(null);
    }
  }, []);

  if (order === undefined) return <div className={styles.placeholder} aria-hidden />;
  if (order === null) {
    return (
      <div className={`${styles.empty} rise-in`}>
        <p>{t.checkout.noOrder}</p>
        <Link href={href('/shop')} className="btn btn-dark">
          {t.bag.continueShopping}
        </Link>
      </div>
    );
  }

  return (
    <div className={`${styles.empty} rise-in`}>
      <h1 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>{t.checkout.confirmedTitle}</h1>
      <p className="eyebrow">
        {t.checkout.orderNumber}: <strong>{order.orderNumber}</strong>
      </p>
      <p>{order.paymentMethod === 'COD' ? t.checkout.confirmedCod : t.checkout.confirmedCard}</p>
      <div style={{ width: '100%', maxWidth: 420 }}>
        <OrderSummary
          subtotalCents={order.subtotalCents}
          discountCents={order.discountCents}
          deliveryCents={order.deliveryCents}
          totalCents={order.totalCents}
        />
      </div>
      <Link href={href('/shop')} className="btn btn-dark">
        {t.bag.continueShopping}
      </Link>
      <Link
        href={href(`/track-order?order=${encodeURIComponent(order.orderNumber)}`)}
        className="btn btn-outline"
      >
        {t.footer.trackOrder}
      </Link>
    </div>
  );
}
