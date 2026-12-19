'use client';

import { useState } from 'react';
import type { ProductDetail } from '@/lib/catalog';
import { useCart } from '@/components/cart/CartProvider';
import { VariantPicker } from './VariantPicker';

export function AddToBag({ product }: { product: ProductDetail }) {
  const { add } = useCart();
  const [added, setAdded] = useState<string>();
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
            },
            1,
          );
          setAdded(`${product.name} (${v.size}, ${v.color}) added to your bag`);
        }}
      />
      <p role="status" className="eyebrow">
        {added}
      </p>
    </>
  );
}
