'use client';

import { useMemo, useState } from 'react';
import type { Variant } from '@/lib/catalog';
import { formatPrice } from '@/lib/money';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { ColorSwatch } from '@/components/ui/ColorSwatch';
import { Collapse } from '@/components/ui/Presence';
import { NotifyMe } from './NotifyMe';
import styles from './VariantPicker.module.css';

const unique = <T,>(xs: T[]) => [...new Set(xs)];

/**
 * Color first, then size (sizes already arrive in shopper order from the API).
 * Sold-out sizes stay visible and selectable: choosing one offers an email
 * when it is back instead of the bag button.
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
      <Collapse>
        {selected && selected.priceCents !== basePriceCents && (
          <p className={styles.price}>{formatPrice(selected.priceCents)}</p>
        )}
      </Collapse>

      <fieldset className={styles.group}>
        <legend className="eyebrow">
          {t.catalog.color}
          {color ? `: ${color}` : ''}
        </legend>
        {/* Round swatches; the name shows in the legend, on hover and to screen readers. */}
        <div className={styles.swatches}>
          {colors.map((c) => {
            const soldOut = !variants.some((v) => v.color === c && v.available);
            return (
              <label key={c} className={styles.swatchOption} data-name={c} title={c}>
                <input
                  type="radio"
                  name="color"
                  value={c}
                  aria-label={soldOut ? format(t.product.colorSoldOut, { color: c }) : c}
                  checked={color === c}
                  onChange={() => {
                    setColor(c);
                    setSize(undefined);
                  }}
                />
                <span className={styles.ring} data-sold-out={soldOut || undefined}>
                  <ColorSwatch name={c} size="lg" />
                </span>
              </label>
            );
          })}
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
                  disabled={!v}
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
        {selected?.lowStock && <span className="fade-in">{t.product.fewLeft}</span>}
      </p>

      <Collapse>
        {selected && !selected.available && (
          <NotifyMe key={selected.id} variantId={selected.id} size={selected.size} />
        )}
      </Collapse>
      <Collapse>
        {(!selected || selected.available) && (
          <button
            type="button"
            className={styles.add}
            disabled={!selected}
            onClick={() => selected && onAdd(selected)}
          >
            {selected ? t.product.addToBag : t.product.selectSize}
          </button>
        )}
      </Collapse>
    </div>
  );
}
