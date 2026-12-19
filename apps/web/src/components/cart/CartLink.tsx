'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';
import { plural } from '@/i18n/dictionaries';
import { useCart } from './CartProvider';

export function CartLink() {
  const { count } = useCart();
  const { t, href } = useI18n();
  return (
    <Link href={href('/cart')} aria-label={plural(count, t.nav.bagOne, t.nav.bagOther)}>
      {t.nav.bag}
      {count > 0 ? ` (${count})` : ''}
    </Link>
  );
}
