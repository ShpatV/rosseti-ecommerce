'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { focusField } from '@/components/ui/motion';
import { Collapse } from '@/components/ui/Presence';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { format } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import { formatOrderDate, trackOrder, trackSteps, type TrackedOrder } from '@/lib/account';
import { colorName } from '@/lib/color-names';
import { localName } from '@/lib/localized';
import { formatPrice } from '@/lib/money';
import styles from './TrackOrder.module.css';
import account from './account.module.css';

/** Order lookup for guests: order number plus the phone or email from checkout. */
export function TrackOrder() {
  const { t, href, locale } = useI18n();
  const initial = useSearchParams().get('order') ?? '';
  const [values, setValues] = useState({ orderNumber: initial.slice(0, 20), contact: '' });
  const [errors, setErrors] = useState<{ orderNumber?: string; contact?: string }>({});
  const [failure, setFailure] = useState<string>();
  const [order, setOrder] = useState<TrackedOrder>();
  const [busy, setBusy] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailure(undefined);
    const orderNumber = values.orderNumber.trim();
    const contact = values.contact.trim();
    const next = {
      orderNumber: /^(rks-?)?\d{1,9}$/i.test(orderNumber) ? undefined : t.track.orderNumberHint,
      contact:
        contact.includes('@') || contact.replace(/\D/g, '').length >= 8
          ? undefined
          : t.track.contactInvalid,
    };
    setErrors(next);
    if (next.orderNumber || next.contact) {
      focusField(next.orderNumber ? firstField.current : document.getElementById('track-contact'));
      return;
    }
    setBusy(true);
    try {
      setOrder(await trackOrder(orderNumber, contact));
    } catch (err) {
      setFailure(
        err instanceof ApiError && err.status === 404
          ? t.track.notFound
          : err instanceof ApiError && err.status === 429
            ? t.track.tooMany
            : t.track.failed,
      );
    } finally {
      setBusy(false);
    }
  }

  if (order) {
    const steps = trackSteps(order.status);
    return (
      <div className={styles.result}>
        <div className={styles.head}>
          <h2>{order.orderNumber}</h2>
          <p className={account.hint}>
            <span>
              {format(t.track.placed, { date: formatOrderDate(order.createdAt, locale) })}
            </span>
            {' · '}
            <span>{format(t.track.deliverTo, { city: order.shippingCity })}</span>
          </p>
        </div>
        {steps ? (
          <ol className={styles.steps} aria-label={t.track.progress}>
            {steps.map((s) => (
              <li
                key={s.step}
                data-state={s.state}
                aria-current={s.state === 'current' ? 'step' : undefined}
              >
                <span className={styles.dot} aria-hidden />
                {t.track.steps[s.step]}
              </li>
            ))}
          </ol>
        ) : (
          <p className="message" data-tone="danger">
            {t.track.cancelled}
          </p>
        )}
        <div className={styles.grid}>
          <ul className={account.orders}>
            {order.items.map((i, n) => (
              <li key={n} className={account.order}>
                <div>
                  <strong>{localName(i.productName, i.productNameSq, locale)}</strong>
                  <p className={account.hint}>
                    {i.size} · {colorName(i.color, locale)} × {i.quantity}
                  </p>
                </div>
                <span />
                <span className={account.total}>{formatPrice(i.unitPriceCents * i.quantity)}</span>
              </li>
            ))}
          </ul>
          <div>
            <OrderSummary
              subtotalCents={order.subtotalCents}
              discountCents={order.discountCents}
              deliveryCents={order.deliveryCents}
              totalCents={order.totalCents}
            />
            <p className={account.hint} style={{ marginTop: 'var(--space-4)' }}>
              {t.track.payment}: {t.track.paymentStatus[order.paymentStatus]}
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setOrder(undefined);
              setValues({ orderNumber: '', contact: '' });
              requestAnimationFrame(() => firstField.current?.focus());
            }}
          >
            {t.track.another}
          </button>
          <Link href={href('/login')} className={account.link}>
            {t.track.accountHint}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={`${account.auth} fade-in`}>
      <form onSubmit={submit} noValidate className={account.form}>
        <p className={account.hint}>{t.track.intro}</p>
        <div className={account.field}>
          <label htmlFor="track-number">{t.track.orderNumber}</label>
          <input
            id="track-number"
            className="input"
            ref={firstField}
            autoComplete="off"
            inputMode="text"
            maxLength={20}
            placeholder="RKS-10001"
            value={values.orderNumber}
            aria-invalid={errors.orderNumber ? true : undefined}
            aria-describedby="track-number-hint"
            onChange={(e) => {
              setValues({ ...values, orderNumber: e.target.value });
              setErrors({ ...errors, orderNumber: undefined });
            }}
          />
          <p id="track-number-hint" className={errors.orderNumber ? account.error : account.hint}>
            {t.track.orderNumberHint}
          </p>
        </div>
        <div className={account.field}>
          <label htmlFor="track-contact">{t.track.contact}</label>
          <input
            id="track-contact"
            className="input"
            autoComplete="tel"
            maxLength={254}
            value={values.contact}
            aria-invalid={errors.contact ? true : undefined}
            aria-describedby={errors.contact ? 'track-contact-error' : undefined}
            onChange={(e) => {
              setValues({ ...values, contact: e.target.value });
              setErrors({ ...errors, contact: undefined });
            }}
          />
          <Collapse>
            {errors.contact && (
              <p id="track-contact-error" className={account.error}>
                {errors.contact}
              </p>
            )}
          </Collapse>
        </div>
        <Collapse>
          {failure && (
            <p role="alert" className="message" data-tone="danger">
              {failure}
            </p>
          )}
        </Collapse>
        <button type="submit" className="btn btn-dark" disabled={busy}>
          {t.track.submit}
        </button>
      </form>
    </div>
  );
}
