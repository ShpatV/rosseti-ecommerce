'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format, plural } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import { accountApi, formatOrderDate, type CustomerOrderSummary } from '@/lib/account';
import { formatPrice } from '@/lib/money';
import styles from './account.module.css';

/** A shopper's orders, newest first. Signed-out visitors are sent to sign in. */
export function AccountOrders({ limit }: { limit?: number }) {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const [orders, setOrders] = useState<CustomerOrderSummary[]>();
  const [error, setError] = useState(false);

  useEffect(() => {
    accountApi
      .orders()
      .then(setOrders)
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) {
          router.push(`${href('/login')}?next=${encodeURIComponent(href('/account/orders'))}`);
        } else {
          setError(true);
        }
      });
  }, [href, router]);

  if (error) return <p className={styles.error}>{t.account.failed}</p>;
  if (!orders) return <div className={styles.placeholder} aria-hidden />;
  if (!orders.length) return <p className={styles.hint}>{t.account.noOrders}</p>;

  return (
    <ul className={`${styles.orders} fade-in`}>
      {orders.slice(0, limit).map((o) => (
        <li key={o.id} className={styles.order}>
          <div>
            <Link href={href(`/account/orders/${o.id}`)} className={styles.orderNumber}>
              {o.orderNumber}
            </Link>
            <p className={styles.hint}>
              {format(t.account.placed, { date: formatOrderDate(o.createdAt, locale) })} ·{' '}
              {plural(o.itemCount, t.account.itemsOne, t.account.itemsOther)}
            </p>
          </div>
          <span className={styles.status} data-status={o.status}>
            {t.account.status[o.status]}
          </span>
          <span className={styles.total}>{formatPrice(o.totalCents)}</span>
        </li>
      ))}
    </ul>
  );
}
