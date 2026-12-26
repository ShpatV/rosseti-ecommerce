'use client';

import { useState } from 'react';
import type { ProductDetail } from '@/lib/catalog';
import { useCart } from '@/components/cart/CartProvider';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { colorName } from '@/lib/color-names';
import { useChosenColor } from './ChosenColor';
import { VariantPicker } from './VariantPicker';
import { AddedToBag, type AddedItem } from './AddedToBag';

export function AddToBag({
  product,
  fitNote,
}: {
  product: ProductDetail;
  /** Shown under the sizes, where the shopper wonders which one to take. */
  fitNote?: React.ReactNode;
}) {
  const { add, count } = useCart();
  const { t, locale } = useI18n();
  const { setColor } = useChosenColor();
  const [added, setAdded] = useState<string>();
  const [panel, setPanel] = useState<AddedItem>();
  /** The photo of the chosen colour, if the team marked one. */
  const photo = (color: string) =>
    (product.images.find((i) => i.color === color) ?? product.images[0])?.url;
  return (
    <>
      <VariantPicker
        variants={product.variants}
        basePriceCents={product.priceCents}
        fitNote={fitNote}
        onColor={setColor}
        onAdd={(v) => {
          add(
            {
              variantId: v.id,
              name: product.name,
              nameSq: product.nameSq,
              size: v.size,
              color: v.color,
              priceCents: v.priceCents,
              wasPriceCents: v.wasPriceCents,
              imageUrl: photo(v.color),
              slug: product.slug,
            },
            1,
          );
          setAdded(
            format(t.product.added, {
              name: product.name,
              size: v.size,
              color: colorName(v.color, locale),
            }),
          );
          setPanel({
            name: product.name,
            size: v.size,
            color: v.color,
            priceCents: v.priceCents,
            wasPriceCents: v.wasPriceCents,
            imageUrl: photo(v.color),
          });
        }}
      />
      {/* The panel shows it; this says it. */}
      <p role="status" className="visually-hidden">
        {added}
      </p>
      {panel && <AddedToBag item={panel} count={count} onClose={() => setPanel(undefined)} />}
    </>
  );
}
