'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { centsToInput, parsePriceInput } from '@/lib/admin-forms';
import { formatDateTime } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import styles from './admin.module.css';

/** Delivery fee and free-delivery threshold. Changes apply to the next bag. */
export function StoreSettingsForm() {
  const [fee, setFee] = useState<string>();
  const [freeFrom, setFreeFrom] = useState('');
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    adminApi
      .getSettings()
      .then((s) => {
        setFee(centsToInput(s.deliveryFeeCents));
        setFreeFrom(s.freeDeliveryFromCents ? centsToInput(s.freeDeliveryFromCents) : '');
        setUpdatedAt(s.updatedAt);
      })
      .catch(() => setError('Could not load settings.'));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(undefined);
    setSaved(false);
    const deliveryFeeCents = fee?.trim() ? parsePriceInput(fee) : 0;
    const freeDeliveryFromCents = freeFrom.trim() ? parsePriceInput(freeFrom) : 0;
    if (deliveryFeeCents === null || deliveryFeeCents > 100_00) {
      setError('Enter the delivery fee in €, from 0 to 100, e.g. 2,50.');
      return;
    }
    if (freeDeliveryFromCents === null) {
      setError('Enter the free-delivery amount in €, e.g. 50, or leave it empty.');
      return;
    }
    setSaving(true);
    try {
      const s = await adminApi.saveSettings({ deliveryFeeCents, freeDeliveryFromCents });
      setUpdatedAt(s.updatedAt);
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 403
          ? 'Only admins can change delivery prices.'
          : err instanceof ApiError
            ? err.message
            : 'Could not save.',
      );
    } finally {
      setSaving(false);
    }
  }

  if (fee === undefined) {
    return error ? (
      <p role="alert" className={styles.error}>
        {error}
      </p>
    ) : (
      <p className={styles.muted}>Loading…</p>
    );
  }

  const feeCents = parsePriceInput(fee || '0');
  const freeCents = freeFrom.trim() ? parsePriceInput(freeFrom) : 0;
  const summary =
    feeCents === 0
      ? 'Delivery is free on every order.'
      : feeCents && freeCents
        ? `Shoppers pay ${formatPrice(feeCents)} for delivery, free from ${formatPrice(freeCents)}.`
        : feeCents
          ? `Shoppers pay ${formatPrice(feeCents)} for delivery on every order.`
          : null;

  return (
    <form className={styles.card} onSubmit={save} aria-label="Delivery settings">
      <h2>Delivery</h2>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Delivery fee (€)</span>
          <input
            value={fee}
            inputMode="decimal"
            placeholder="0,00"
            onChange={(e) => setFee(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>Free delivery from (€, optional)</span>
          <input
            value={freeFrom}
            inputMode="decimal"
            placeholder="No threshold"
            onChange={(e) => setFreeFrom(e.target.value)}
          />
        </label>
      </div>
      {summary && <p className={styles.muted}>{summary}</p>}
      <div className={styles.actions}>
        <button type="submit" className={styles.primary} disabled={saving}>
          Save settings
        </button>
        {saved && (
          <p role="status" className={styles.muted}>
            Saved. The shop uses the new prices now.
          </p>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
      <p className={styles.muted}>
        {updatedAt ? `Last changed ${formatDateTime(updatedAt)}.` : 'Using the default values.'}
      </p>
    </form>
  );
}
