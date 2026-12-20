'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format, type Dictionary } from '@/i18n/dictionaries';
import type { PromotionErrorReason, Quote } from '@/lib/checkout';
import { useCart } from './CartProvider';
import styles from './BagView.module.css';

const REASONS: PromotionErrorReason[] = [
  'NOT_FOUND',
  'NOT_STARTED',
  'EXPIRED',
  'USED_UP',
  'MIN_SUBTOTAL',
  'NOT_ELIGIBLE',
];

export const promoErrorText = (t: Dictionary, reason: string) =>
  t.promo[(REASONS as string[]).includes(reason) ? (reason as PromotionErrorReason) : 'NOT_FOUND'];

/** Enter or remove a discount code. The API decides whether it applies. */
export function PromoCodeField({ quote }: { quote?: Quote }) {
  const { t } = useI18n();
  const { promoCode, setPromoCode } = useCart();
  const [draft, setDraft] = useState('');

  if (promoCode && quote?.promotion) {
    return (
      <div className={styles.promo}>
        <p role="status" className={styles.promoApplied}>
          {format(t.promo.applied, { code: quote.promotion.code })}
        </p>
        <button type="button" className={styles.linkButton} onClick={() => setPromoCode(null)}>
          {t.promo.remove}
        </button>
      </div>
    );
  }

  const error = promoCode && quote?.promotionError;
  return (
    <form
      className={styles.promo}
      onSubmit={(e) => {
        e.preventDefault();
        if (draft.trim()) setPromoCode(draft);
      }}
    >
      <label htmlFor="promo-code" className={styles.promoLabel}>
        {t.promo.label}
      </label>
      <div className={styles.promoRow}>
        <input
          id="promo-code"
          value={draft}
          maxLength={40}
          autoCapitalize="characters"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'promo-code-error' : undefined}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn btn-dark">
          {t.promo.apply}
        </button>
      </div>
      {error && (
        <p id="promo-code-error" className={styles.warn}>
          {promoErrorText(t, error)}
        </p>
      )}
    </form>
  );
}
