import type { Locale } from '@/i18n/config';
import { format, type Dictionary } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import type { CheckoutOptions } from '@/lib/checkout';
import { formatPrice } from '@/lib/money';
import styles from './ProductInfo.module.css';

function costLine(o: CheckoutOptions, priceCents: number, t: Dictionary) {
  if (o.feeCents === 0) return t.product.deliveryFree;
  if (o.freeFromCents > 0 && priceCents >= o.freeFromCents) return t.product.deliveryThisFree;
  const fee = formatPrice(o.feeCents);
  return o.freeFromCents > 0
    ? format(t.product.deliveryFeeFree, { fee, from: formatPrice(o.freeFromCents) })
    : format(t.product.deliveryFee, { fee });
}

function daysLine({ min, max }: { min: number; max: number }, t: Dictionary) {
  if (max === 0) return t.product.deliverySameDay;
  if (min === max) {
    return max === 1 ? t.product.deliveryDay : format(t.product.deliveryDays, { days: max });
  }
  return format(t.product.deliveryDays, { days: `${min}–${max}` });
}

/** What delivery costs, how long it takes and how to pay, beside the bag button. */
export function DeliveryInfo({
  options,
  priceCents,
  locale,
}: {
  options: CheckoutOptions | null;
  priceCents: number;
  locale?: Locale;
}) {
  if (!options) return null;
  const { t } = translator(locale);
  const cash = options.paymentMethods.includes('COD');
  const card = options.paymentMethods.includes('CARD_POS');
  return (
    <ul className={styles.delivery}>
      <li>{costLine(options, priceCents, t)}</li>
      {options.deliveryDays && <li>{daysLine(options.deliveryDays, t)}</li>}
      <li>
        {cash && card ? t.product.payOnDelivery : card ? t.product.payCard : t.product.payCash}
      </li>
    </ul>
  );
}
