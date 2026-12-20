'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { IconAction } from '@/components/ui/IconAction';
import { plural } from '@/i18n/dictionaries';
import { useCart } from './CartProvider';

export function CartLink({ withLabel }: { withLabel?: boolean }) {
  const { count } = useCart();
  const { t, href } = useI18n();
  return (
    <IconAction
      href={href('/cart')}
      icon="bag"
      text={t.nav.bag}
      label={count > 0 ? plural(count, t.nav.bagOne, t.nav.bagOther) : t.nav.bag}
      count={count}
      withLabel={withLabel}
    />
  );
}
