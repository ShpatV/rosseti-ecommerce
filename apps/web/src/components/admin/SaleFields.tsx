'use client';

import { centsToInput, parsePriceInput, percentOff } from '@/lib/admin-forms';
import { formatPrice } from '@/lib/money';
import { salePercent } from '@/lib/sale';
import styles from './admin.module.css';

export interface SaleDraft {
  /** As typed, in €. Empty = not on sale. */
  price: string;
  /** Values of datetime-local inputs. */
  startsAt: string;
  endsAt: string;
}
export const NO_SALE: SaleDraft = { price: '', startsAt: '', endsAt: '' };

/** The draft as the API takes it, or a message about what is wrong. */
export function saleBody(d: SaleDraft, priceCents: number) {
  if (!d.price.trim()) return { salePriceCents: null, saleStartsAt: null, saleEndsAt: null };
  const salePriceCents = parsePriceInput(d.price);
  if (salePriceCents === null) return 'Enter the sale price like 19,90, or leave it empty.';
  if (salePriceCents >= priceCents) return 'The sale price must be lower than the regular price.';
  if (d.startsAt && d.endsAt && d.startsAt >= d.endsAt) return 'The sale must end after it starts.';
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  return { salePriceCents, saleStartsAt: iso(d.startsAt), saleEndsAt: iso(d.endsAt) };
}

const QUICK = [10, 20, 30, 50];

/** Sale price for one product: type it, or pick a percentage. */
export function SaleFields(props: {
  /** The regular price as typed. */
  regular: string;
  value: SaleDraft;
  onChange: (v: SaleDraft) => void;
}) {
  const { value, onChange } = props;
  const regular = parsePriceInput(props.regular);
  const sale = value.price.trim() ? parsePriceInput(value.price) : null;
  const percent = regular && sale !== null ? salePercent(sale, regular) : null;
  return (
    <fieldset className={styles.translation}>
      <legend>Sale</legend>
      <div className={styles.grid2}>
        <label className={styles.field}>
          <span>Sale price (€)</span>
          <input
            inputMode="decimal"
            placeholder="Not on sale"
            value={value.price}
            onChange={(e) => onChange({ ...value, price: e.target.value })}
          />
        </label>
        <div className={styles.field}>
          <span id="sale-quick">Or take off</span>
          <div className={styles.actions} role="group" aria-labelledby="sale-quick">
            {QUICK.map((p) => (
              <button
                key={p}
                type="button"
                className={styles.secondary}
                disabled={!regular}
                onClick={() => onChange({ ...value, price: centsToInput(percentOff(regular!, p)) })}
              >
                {p}%
              </button>
            ))}
            {value.price && (
              <button type="button" className={styles.secondary} onClick={() => onChange(NO_SALE)}>
                No sale
              </button>
            )}
          </div>
        </div>
        {value.price && (
          <>
            <label className={styles.field}>
              <span>Sale starts (optional)</span>
              <input
                type="datetime-local"
                value={value.startsAt}
                onChange={(e) => onChange({ ...value, startsAt: e.target.value })}
              />
            </label>
            <label className={styles.field}>
              <span>Sale ends (optional)</span>
              <input
                type="datetime-local"
                value={value.endsAt}
                onChange={(e) => onChange({ ...value, endsAt: e.target.value })}
              />
            </label>
          </>
        )}
      </div>
      <small className={styles.muted}>
        {percent && regular && sale !== null
          ? `Shoppers see ${formatPrice(sale)}, with ${formatPrice(regular)} crossed out and a −${percent}% label.`
          : 'Shoppers see the old price crossed out and a label such as −20%.'}
      </small>
    </fieldset>
  );
}
