'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { formatPrice } from '@/lib/money';
import styles from './BagView.module.css';

/** Subtotal, delivery and total. Delivery is omitted until the API has priced it. */
export function OrderSummary(props: {
  subtotalCents: number;
  deliveryCents?: number;
  discountCents?: number;
  totalCents: number;
  /** 0 or missing = no threshold. */
  freeDeliveryFromCents?: number;
  children?: React.ReactNode;
}) {
  const { t } = useI18n();
  // Threshold applies to goods after discount, same as the API.
  const toFree =
    props.deliveryCents && props.freeDeliveryFromCents
      ? props.freeDeliveryFromCents - (props.subtotalCents - (props.discountCents ?? 0))
      : 0;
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
      {toFree > 0 && (
        <p className={styles.hint}>
          {format(t.bag.freeDeliveryHint, { amount: formatPrice(toFree) })}
        </p>
      )}
    </section>
  );
}
