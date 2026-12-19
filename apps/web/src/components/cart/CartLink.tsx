'use client';

import Link from 'next/link';
import { useCart } from './CartProvider';

export function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" aria-label={`Bag, ${count} item${count === 1 ? '' : 's'}`}>
      Bag{count > 0 ? ` (${count})` : ''}
    </Link>
  );
}
