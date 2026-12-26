'use client';

import { useEffect, useState } from 'react';
import { ApiError } from '@/lib/api';
import { adminApi } from '@/lib/admin-api';
import { centsToInput, parsePriceInput } from '@/lib/admin-forms';
import { formatDateTime } from '@/lib/admin-orders';
import { formatPrice } from '@/lib/money';
import { FormFooter } from './Message';
import { AdminForm } from './AdminForm';
import styles from './admin.module.css';
import { DetailSkeleton } from './TableSkeleton';

/** Both days, both empty, or null when they make no sense. */
function deliveryDays(min: string, max: string) {
  if (!min.trim() && !max.trim()) return { deliveryDaysMin: null, deliveryDaysMax: null };
  const [a, b] = [Number(min), Number(max)];
  const ok = [a, b].every((n) => Number.isInteger(n) && n >= 0 && n <= 60) && a <= b;
  return ok ? { deliveryDaysMin: a, deliveryDaysMax: b } : null;
}

/** Delivery fee and free-delivery threshold. Changes apply to the next bag. */
export function StoreSettingsForm() {
  const [fee, setFee] = useState<string>();
  const [freeFrom, setFreeFrom] = useState('');
  const [daysMin, setDaysMin] = useState('');
  const [daysMax, setDaysMax] = useState('');
  const [loyaltyMin, setLoyaltyMin] = useState('3');
  const [lowStock, setLowStock] = useState('3');
  const [cod, setCod] = useState(true);
  const [card, setCard] = useState(true);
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
        setDaysMin(s.deliveryDaysMin === null ? '' : String(s.deliveryDaysMin));
        setDaysMax(s.deliveryDaysMax === null ? '' : String(s.deliveryDaysMax));
        setLoyaltyMin(String(s.loyaltyMinOrders));
        setLowStock(String(s.lowStockThreshold));
        setCod(s.codEnabled);
        setCard(s.cardOnDeliveryEnabled);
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
    const days = deliveryDays(daysMin, daysMax);
    if (!days) {
      setError('Enter the delivery days as two numbers from 0 to 60, or leave both empty.');
      return;
    }
    const loyaltyMinOrders = Number(loyaltyMin);
    if (!Number.isInteger(loyaltyMinOrders) || loyaltyMinOrders < 1 || loyaltyMinOrders > 100) {
      setError('Enter the number of orders for a loyalty reward, from 1 to 100.');
      return;
    }
    const lowStockThreshold = Number(lowStock);
    if (!Number.isInteger(lowStockThreshold) || lowStockThreshold < 1 || lowStockThreshold > 50) {
      setError('Enter the low-stock level as a number of units, from 1 to 50.');
      return;
    }
    if (!cod && !card) {
      setError('Keep at least one payment method switched on.');
      return;
    }
    setSaving(true);
    try {
      const s = await adminApi.saveSettings({
        deliveryFeeCents,
        freeDeliveryFromCents,
        ...days,
        loyaltyMinOrders,
        lowStockThreshold,
        codEnabled: cod,
        cardOnDeliveryEnabled: card,
      });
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
      <DetailSkeleton />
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
    <AdminForm
      onEdit={() => {
        setError(undefined);
        setSaved(false);
      }}
      className={`${styles.card} ${styles.appear}`}
      onSubmit={save}
      aria-label="Shop settings"
    >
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
        <label className={styles.field}>
          <span>Delivery takes, from (working days)</span>
          <input
            value={daysMin}
            inputMode="numeric"
            placeholder="Not shown"
            onChange={(e) => setDaysMin(e.target.value)}
          />
        </label>
        <label className={styles.field}>
          <span>To (working days)</span>
          <input
            value={daysMax}
            inputMode="numeric"
            placeholder="Not shown"
            onChange={(e) => setDaysMax(e.target.value)}
          />
        </label>
      </div>
      {summary && <p className={styles.muted}>{summary}</p>}
      <h2>Payment</h2>
      <div className={styles.grid2}>
        <label className={styles.checkbox}>
          <input type="checkbox" checked={cod} onChange={(e) => setCod(e.target.checked)} />
          <span>Cash on delivery</span>
        </label>
        <label className={styles.checkbox}>
          <input type="checkbox" checked={card} onChange={(e) => setCard(e.target.checked)} />
          <span>Card on delivery</span>
        </label>
      </div>
      <h2>Stock</h2>
      <div className={styles.grid2}>
        <div className={styles.field}>
          <label htmlFor="low-stock">Low-stock level (units)</label>
          <input
            id="low-stock"
            value={lowStock}
            inputMode="numeric"
            onChange={(e) => setLowStock(e.target.value)}
          />
          <small className={styles.muted}>
            At or below this, shoppers see &quot;only a few left&quot; and the size shows under
            Inventory &gt; Low.
          </small>
        </div>
      </div>
      <h2>Loyalty</h2>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Suggest a reward after (orders)</span>
          <input
            value={loyaltyMin}
            inputMode="numeric"
            onChange={(e) => setLoyaltyMin(e.target.value)}
          />
        </label>
      </div>
      <p className={styles.muted}>
        Customers who reach this many orders (not cancelled) since their last reward show up under
        Loyalty.
      </p>
      <FormFooter error={error} success={saved && 'Saved. Changes apply to the shop right away.'}>
        <button type="submit" className={styles.primary} disabled={saving}>
          Save settings
        </button>
      </FormFooter>
      <p className={styles.muted}>
        {updatedAt ? `Last changed ${formatDateTime(updatedAt)}.` : 'Using the default values.'}
      </p>
    </AdminForm>
  );
}
