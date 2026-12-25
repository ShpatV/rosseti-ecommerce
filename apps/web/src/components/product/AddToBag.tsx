'use client';

import { useState } from 'react';
import type { ProductDetail } from '@/lib/catalog';
import { useCart } from '@/components/cart/CartProvider';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { VariantPicker } from './VariantPicker';
import { AddedToBag, type AddedItem } from './AddedToBag';

export function AddToBag({ product }: { product: ProductDetail }) {
  const { add, count } = useCart();
  const { t } = useI18n();
  const [added, setAdded] = useState<string>();
  const [panel, setPanel] = useState<AddedItem>();
  return (
    <>
      <VariantPicker
        variants={product.variants}
        basePriceCents={product.priceCents}
        onAdd={(v) => {
          add(
            {
              variantId: v.id,
              name: product.name,
              size: v.size,
              color: v.color,
              priceCents: v.priceCents,
              imageUrl: product.images[0]?.url,
              slug: product.slug,
            },
            1,
          );
          setAdded(format(t.product.added, { name: product.name, size: v.size, color: v.color }));
          setPanel({
            name: product.name,
            size: v.size,
            color: v.color,
            priceCents: v.priceCents,
            imageUrl: product.images[0]?.url,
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
