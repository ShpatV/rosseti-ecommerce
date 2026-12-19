'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { formatPrice } from '@/lib/money';
import styles from './BagView.module.css';

/** Subtotal, delivery and total. Delivery is omitted until the API has priced it. */
export function OrderSummary(props: {
  subtotalCents: number;
  deliveryCents?: number;
  discountCents?: number;
  totalCents: number;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section aria-label={t.bag.summary} className={styles.summary}>
      {props.children}
      <dl>
        <div>
          <dt>{t.bag.subtotal}</dt>
          <dd>{formatPrice(props.subtotalCents)}</dd>
        </div>
        {!!props.discountCents && (
          <div>
            <dt>{t.promo.discount}</dt>
            <dd>−{formatPrice(props.discountCents)}</dd>
          </div>
        )}
        {props.deliveryCents !== undefined && (
          <div>
            <dt>{t.bag.delivery}</dt>
            <dd>{props.deliveryCents === 0 ? t.bag.free : formatPrice(props.deliveryCents)}</dd>
          </div>
        )}
        <div className={styles.total}>
          <dt>{t.bag.total}</dt>
          <dd>
            <strong>{formatPrice(props.totalCents)}</strong>
          </dd>
        </div>
      </dl>
    </section>
  );
}
