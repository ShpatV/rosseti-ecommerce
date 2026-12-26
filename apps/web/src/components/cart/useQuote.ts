'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { applyQuote, quoteCart, type Quote } from '@/lib/checkout';
import { useCart } from './CartProvider';

type Notices = ReturnType<typeof applyQuote>['notices'];

/**
 * Re-prices the bag against the API whenever its items or quantities change,
 * and writes the current names and prices back into the bag.
 */
export function useQuote() {
  const { locale } = useI18n();
  const { cart, ready, replace, promoCode } = useCart();
  const [quote, setQuote] = useState<Quote>();
  const [notices, setNotices] = useState<Notices>({ priceChanged: [], soldOut: [], removed: [] });
  const [failed, setFailed] = useState(false);
  const key =
    cart.lines.map((l) => `${l.variantId}:${l.quantity}`).join(',') + `|${promoCode ?? ''}`;

  useEffect(() => {
    if (!ready || !cart.lines.length) {
      setQuote(undefined);
      return;
    }
    let cancelled = false;
    quoteCart(cart, promoCode)
      .then((q) => {
        if (cancelled) return;
        const result = applyQuote(cart, q, locale);
        setQuote(q);
        setFailed(false);
        setNotices((prev) => ({
          ...result.notices,
          // Keep the "removed" note after the bag changes again.
          removed: result.notices.removed.length ? result.notices.removed : prev.removed,
        }));
        if (JSON.stringify(result.cart) !== JSON.stringify(cart)) replace(result.cart);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
    // `cart` changes with every repricing; the key covers what matters.
  }, [ready, key]);

  return { quote, notices, failed };
}
