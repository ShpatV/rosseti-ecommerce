'use client';

import { useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Collapse } from '@/components/ui/Presence';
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
  const [draft, setDraft] = useState(promoCode ?? '');

  const applied = !!promoCode && quote?.promotion;
  const error = promoCode && quote?.promotionError;
  return (
    <>
      <Collapse>
        {applied && (
          <div className={styles.promo}>
            <p role="status" className={styles.promoApplied}>
              {format(t.promo.applied, { code: applied.code })}
            </p>
            <button type="button" className={styles.linkButton} onClick={() => setPromoCode(null)}>
              {t.promo.remove}
            </button>
          </div>
        )}
      </Collapse>
      <Collapse>
        {!applied && (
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
                className="input"
                value={draft}
                maxLength={40}
                autoCapitalize="characters"
                autoComplete="off"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'promo-code-error' : undefined}
                onChange={(e) => {
                  setDraft(e.target.value);
                  // Correcting a refused code withdraws it, and its message with it.
                  if (error) setPromoCode(null);
                }}
              />
              <button type="submit" className="btn btn-outline">
                {t.promo.apply}
              </button>
            </div>
            <Collapse>
              {error && (
                <p id="promo-code-error" className={styles.warn}>
                  {promoErrorText(t, error)}
                </p>
              )}
            </Collapse>
          </form>
        )}
      </Collapse>
    </>
  );
}
