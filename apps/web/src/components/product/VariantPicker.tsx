'use client';

import { useMemo, useState } from 'react';
import type { Variant } from '@/lib/catalog';
import { formatPrice } from '@/lib/money';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import styles from './VariantPicker.module.css';

const unique = <T,>(xs: T[]) => [...new Set(xs)];

/**
 * Color first, then size (sizes already arrive in shopper order from the API).
 * Sold-out sizes stay visible but disabled, so shoppers see the full range.
 */
export function VariantPicker({
  variants,
  basePriceCents,
  onAdd,
}: {
  variants: Variant[];
  basePriceCents: number;
  onAdd: (v: Variant) => void;
}) {
  const { t } = useI18n();
  const colors = useMemo(() => unique(variants.map((v) => v.color)), [variants]);
  const [color, setColor] = useState(colors.length === 1 ? colors[0] : undefined);
  const [size, setSize] = useState<string>();

  const sizes = unique(variants.map((v) => v.size));
  const forColor = (s: string) =>
    variants.find((v) => v.size === s && (!color || v.color === color));
  const selected =
    color && size ? variants.find((v) => v.color === color && v.size === size) : undefined;

  return (
    <div className={styles.picker}>
      {/* Only when this variant's price differs from the headline price. */}
      {selected && selected.priceCents !== basePriceCents && (
        <p className={styles.price}>{formatPrice(selected.priceCents)}</p>
      )}

      <fieldset className={styles.group}>
        <legend className="eyebrow">
          {t.catalog.color}
          {color ? `: ${color}` : ''}
        </legend>
        <div className={styles.options}>
          {colors.map((c) => (
            <label key={c} className={styles.option}>
              <input
                type="radio"
                name="color"
                value={c}
                checked={color === c}
                onChange={() => {
                  setColor(c);
                  setSize(undefined);
                }}
              />
              <span>{c}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className="eyebrow">{t.catalog.size}</legend>
        <div className={styles.options}>
          {sizes.map((s) => {
            const v = forColor(s);
            const soldOut = !v?.available;
            return (
              <label key={s} className={styles.option}>
                <input
                  type="radio"
                  name="size"
                  value={s}
                  checked={size === s}
                  disabled={soldOut}
                  aria-label={soldOut ? format(t.product.sizeSoldOut, { size: s }) : s}
                  onChange={() => setSize(s)}
                />
                <span className={soldOut ? styles.soldOut : undefined}>{s}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <p className={styles.hint} aria-live="polite">
        {selected?.lowStock ? t.product.fewLeft : ''}
      </p>

      <button
        type="button"
        className={styles.add}
        disabled={!selected?.available}
        onClick={() => selected && onAdd(selected)}
      >
        {selected ? t.product.addToBag : t.product.selectSize}
      </button>
    </div>
  );
}
