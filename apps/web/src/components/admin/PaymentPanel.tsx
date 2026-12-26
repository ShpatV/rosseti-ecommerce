'use client';

import { useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi, type AdminOrder } from '@/lib/admin-api';
import { centsToInput, parsePriceInput } from '@/lib/admin-forms';
import {
  formatDateTime,
  METHOD_LABELS,
  PAYMENT_NEXT,
  PAYMENT_STATUS_LABELS,
} from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { Collapse } from './Collapse';
import { FormFooter, Message } from './Message';
import feedback from './Feedback.module.css';
import styles from './admin.module.css';

type Step = 'ATTEMPTING' | 'FAILED' | 'PAID' | 'REFUNDED';
const BUTTONS: Record<Step, string> = {
  PAID: 'Mark as paid',
  ATTEMPTING: 'Card in progress',
  FAILED: 'Payment failed…',
  REFUNDED: 'Refund…',
};
/** These open a small form: a reason is required, refunds can be partial. */
const NEEDS_FORM: Step[] = ['FAILED', 'REFUNDED'];

/** Payment status of one order, its history, and what staff can record next. */
export function PaymentPanel({
  order,
  isAdmin,
  onChange,
}: {
  order: AdminOrder;
  isAdmin: boolean;
  onChange: (o: AdminOrder) => void;
}) {
  const [form, setForm] = useState<Step>();
  const [reason, setReason] = useState('');
  const [reference, setReference] = useState('');
  const [amount, setAmount] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const next = PAYMENT_NEXT[order.paymentStatus].filter((s) => s !== 'REFUNDED' || isAdmin);

  async function send(status: Step) {
    setError(undefined);
    const body: Parameters<typeof adminApi.recordPayment>[1] = { status };
    if (NEEDS_FORM.includes(status)) {
      if (!reason.trim()) {
        setFieldError('Say what happened.');
        return;
      }
      body.reason = reason.trim();
    }
    if (reference.trim()) body.reference = reference.trim();
    if (status === 'REFUNDED') {
      const cents = parsePriceInput(amount);
      if (!cents || cents > order.totalCents) {
        setFieldError(`Enter an amount up to ${formatPrice(order.totalCents)}.`);
        return;
      }
      if (cents !== order.totalCents) body.amountCents = cents;
    }
    setBusy(true);
    try {
      onChange(await adminApi.recordPayment(order.id, body));
      setForm(undefined);
      setReason('');
      setReference('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not save the payment.');
    } finally {
      setBusy(false);
    }
  }

  function open(step: Step) {
    setError(undefined);
    setFieldError(undefined);
    if (!NEEDS_FORM.includes(step) && step !== 'ATTEMPTING') return void send(step);
    setForm(step);
    if (step === 'REFUNDED') setAmount(centsToInput(order.totalCents));
  }

  const tone =
    order.paymentStatus === 'FAILED'
      ? styles.badgeOut
      : order.paymentStatus === 'PAID'
        ? styles.badgeDELIVERED
        : order.paymentStatus === 'ATTEMPTING'
          ? styles.badgeSHIPPED
          : '';

  return (
    <section className={styles.card} aria-labelledby="payment-title" role="region">
      <div className={styles.toolbar} style={{ alignItems: 'center', marginBottom: 0 }}>
        <h2 id="payment-title" style={{ margin: 0 }}>
          Payment
        </h2>
        <span className={`${styles.badge} ${tone}`}>
          {PAYMENT_STATUS_LABELS[order.paymentStatus]}
        </span>
        <span className={styles.muted}>
          {METHOD_LABELS[order.paymentMethod]}
          {order.paidAt ? ` · paid ${formatDateTime(order.paidAt)}` : ''}
        </span>
      </div>

      {order.payments.length > 0 && (
        <ol className={styles.timeline}>
          {order.payments.map((p) => (
            <li key={p.id}>
              <strong>{PAYMENT_STATUS_LABELS[p.status]}</strong> · {formatPrice(p.amountCents)} ·{' '}
              {formatDateTime(p.createdAt)}
              {p.actor && <span className={styles.muted}> by {p.actor}</span>}
              {p.provider && <span className={styles.muted}> via {p.provider}</span>}
              {(p.reason || p.reference) && (
                <div>
                  {[p.reason, p.reference && `Ref. ${p.reference}`].filter(Boolean).join(' · ')}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}

      <div>
        <Collapse open={next.length > 0 && !form}>
          <div className={styles.actions}>
            {next.map((s) => (
              <button
                key={s}
                type="button"
                className={
                  s === 'PAID'
                    ? styles.primary
                    : s === 'REFUNDED'
                      ? styles.danger
                      : styles.secondary
                }
                disabled={busy}
                onClick={() => open(s)}
              >
                {BUTTONS[s]}
              </button>
            ))}
          </div>
        </Collapse>

        <Collapse open={!!form}>
          {form && (
            <form
              className={styles.grid2}
              onSubmit={(e) => {
                e.preventDefault();
                void send(form);
              }}
              aria-label={BUTTONS[form].replace('…', '')}
            >
              {NEEDS_FORM.includes(form) && (
                <div className={styles.field}>
                  <label htmlFor="pay-reason">What happened</label>
                  <input
                    id="pay-reason"
                    value={reason}
                    maxLength={300}
                    placeholder={
                      form === 'FAILED' ? 'e.g. card declined, bank error' : 'e.g. returned'
                    }
                    aria-invalid={fieldError && !reason.trim() ? true : undefined}
                    onChange={(e) => {
                      setReason(e.target.value);
                      setFieldError(undefined);
                    }}
                  />
                </div>
              )}
              {form === 'REFUNDED' && (
                <div className={styles.field}>
                  <label htmlFor="pay-amount">Amount (€)</label>
                  <input
                    id="pay-amount"
                    inputMode="decimal"
                    value={amount}
                    onChange={(e) => {
                      setAmount(e.target.value);
                      setFieldError(undefined);
                    }}
                  />
                </div>
              )}
              <div className={styles.field}>
                <label htmlFor="pay-ref">Reference (optional)</label>
                <input
                  id="pay-ref"
                  value={reference}
                  maxLength={100}
                  placeholder="Terminal slip or transaction number"
                  onChange={(e) => setReference(e.target.value)}
                />
              </div>
              <FormFooter error={fieldError}>
                <button type="submit" className={styles.primary} disabled={busy}>
                  Save
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => setForm(undefined)}
                >
                  Back
                </button>
              </FormFooter>
            </form>
          )}
        </Collapse>

        <Message className={feedback.footerMessage}>{error}</Message>
      </div>
    </section>
  );
}
