'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useCart } from '@/components/cart/CartProvider';
import { OrderSummary } from '@/components/cart/OrderSummary';
import { useQuote } from '@/components/cart/useQuote';
import { PromoCodeField } from '@/components/cart/PromoCodeField';
import { useI18n } from '@/components/i18n/I18nProvider';
import { focusField } from '@/components/ui/motion';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import { ApiError } from '@/lib/api';
import {
  KOSOVO_CITIES,
  LAST_ORDER_KEY,
  checkoutOptions,
  placeOrder,
  validateCheckoutForm,
  type CheckoutFormValues,
  type FieldError,
  type PaymentMethod,
} from '@/lib/checkout';
import { colorName } from '@/lib/color-names';
import { localName } from '@/lib/localized';
import { formatPrice } from '@/lib/money';
import { promoErrorText } from '@/components/cart/PromoCodeField';
import { accountApi } from '@/lib/account';
import styles from './CheckoutForm.module.css';

const initial: CheckoutFormValues = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  paymentMethod: 'COD',
};

type TextField = Exclude<keyof CheckoutFormValues, 'paymentMethod'>;

/**
 * Guest checkout with cash or card on delivery. One idempotency key per
 * attempt, so a retry after a dropped connection cannot create a second order.
 */
export function CheckoutForm() {
  const { t, href, locale } = useI18n();
  const router = useRouter();
  const { cart, ready, clear, promoCode } = useCart();
  const { quote } = useQuote();
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<Partial<Record<string, FieldError>>>({});
  const [failure, setFailure] = useState<{ message: string; toBag?: boolean }>();
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKey = useRef<string>(crypto.randomUUID());
  const [signedIn, setSignedIn] = useState<boolean>();
  const [methods, setMethods] = useState<PaymentMethod[]>(['COD', 'CARD_POS']);

  // Only the payment methods the shop offers right now.
  useEffect(() => {
    let live = true;
    checkoutOptions()
      .then((o) => {
        const offered = Array.isArray(o?.paymentMethods)
          ? o.paymentMethods.filter((m): m is PaymentMethod => m === 'COD' || m === 'CARD_POS')
          : [];
        if (!live || !offered.length) return;
        setMethods(offered);
        setValues((v) =>
          offered.includes(v.paymentMethod) ? v : { ...v, paymentMethod: offered[0]! },
        );
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  // A signed-in shopper gets their saved details; anything already typed wins.
  useEffect(() => {
    let live = true;
    accountApi
      .session()
      .then(({ customer: p }) => {
        if (!live) return;
        setSignedIn(!!p);
        if (!p) return;
        const saved = {
          name: p.name,
          phone: p.phone ?? '',
          email: p.email,
          address: p.address ?? '',
          city: p.city ?? '',
        };
        setValues((v) => {
          const next = { ...v };
          for (const [k, val] of Object.entries(saved) as [TextField, string][]) {
            if (!next[k] && val) next[k] = val;
          }
          return next;
        });
      })
      .catch(() => live && setSignedIn(false));
    return () => {
      live = false;
    };
  }, []);

  if (!ready) return <div className={styles.placeholder} aria-hidden />;
  if (!cart.lines.length) {
    return (
      <div className="empty-state fade-in">
        <p className="empty-title">{t.bag.empty}</p>
        <Link href={href('/shop')} className="btn btn-dark">
          {t.bag.continueShopping}
        </Link>
      </div>
    );
  }

  const errorText = (e?: FieldError) =>
    e === 'phone'
      ? t.checkout.invalidPhone
      : e === 'email'
        ? t.checkout.invalidEmail
        : e
          ? t.checkout.required
          : undefined;

  const set = (field: keyof CheckoutFormValues, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validateCheckoutForm(values);
    setErrors(found);
    setFailure(undefined);
    if (Object.keys(found).length) {
      const first = Object.keys(found)[0];
      focusField(document.getElementById(`checkout-${first}`));
      return;
    }
    setSubmitting(true);
    try {
      const order = await placeOrder(cart, values, idempotencyKey.current, promoCode, locale);
      sessionStorage.setItem(LAST_ORDER_KEY, JSON.stringify(order));
      clear();
      router.push(href('/checkout/confirmation'));
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError && err.code === 'OUT_OF_STOCK') {
        const line = cart.lines.find((l) => l.variantId === err.details.variantId);
        setFailure({
          message: format(t.checkout.soldOut, {
            name: line ? localName(line.name, line.nameSq, locale) : '',
          }),
          toBag: true,
        });
      } else if (err instanceof ApiError && err.code === 'PROMOTION_INVALID') {
        setFailure({ message: promoErrorText(t, String(err.details.reason ?? 'NOT_FOUND')) });
      } else if (err instanceof ApiError && err.code === 'PAYMENT_METHOD_UNAVAILABLE') {
        setFailure({ message: t.checkout.methodUnavailable });
      } else if (err instanceof ApiError && err.status === 429) {
        setFailure({ message: t.checkout.tooMany });
      } else if (err instanceof ApiError) {
        setFailure({ message: t.checkout.failed });
      } else {
        setFailure({ message: t.checkout.network });
      }
    }
  }

  const field = (name: TextField, label: string, props: React.ComponentProps<'input'> = {}) => {
    const error = errorText(errors[name]);
    const hint = name === 'phone' ? t.checkout.phoneHint : undefined;
    const describedBy = [error && `checkout-${name}-error`, hint && `checkout-${name}-hint`]
      .filter(Boolean)
      .join(' ');
    return (
      <div className={styles.field}>
        <label htmlFor={`checkout-${name}`}>{label}</label>
        <input
          id={`checkout-${name}`}
          className="input"
          name={name}
          value={values[name]}
          onChange={(e) => set(name, e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          {...props}
        />
        <Collapse>
          {error && (
            <p id={`checkout-${name}-error`} className={styles.error}>
              {error}
            </p>
          )}
        </Collapse>
        {hint && (
          <p id={`checkout-${name}-hint`} className={styles.hint}>
            {hint}
          </p>
        )}
      </div>
    );
  };

  return (
    <form className={`${styles.layout} fade-in`} onSubmit={submit} noValidate>
      <div className={styles.form}>
        <fieldset className={styles.group}>
          <legend>{t.checkout.details}</legend>
          <Collapse>
            {signedIn === false && (
              <p className={styles.signIn}>
                {t.checkout.haveAccount}{' '}
                <Link href={`${href('/login')}?next=${encodeURIComponent(href('/checkout'))}`}>
                  {t.account.signIn}
                </Link>
              </p>
            )}
          </Collapse>
          {field('name', t.checkout.fullName, { autoComplete: 'name', maxLength: 120 })}
          {field('phone', t.checkout.phone, {
            type: 'tel',
            autoComplete: 'tel',
            inputMode: 'tel',
            placeholder: '+383 44 123 456',
            maxLength: 20,
          })}
          {field('email', t.checkout.email, {
            type: 'email',
            autoComplete: 'email',
            maxLength: 254,
          })}
          {field('address', t.checkout.address, {
            autoComplete: 'street-address',
            maxLength: 300,
          })}
          {field('city', t.checkout.city, {
            autoComplete: 'address-level2',
            list: 'kosovo-cities',
            maxLength: 100,
          })}
          <datalist id="kosovo-cities">
            {KOSOVO_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </fieldset>

        <fieldset className={styles.group}>
          <legend>{t.checkout.payment}</legend>
          <Presence>
            {(
              [
                ['COD', t.checkout.cod, t.checkout.codHint],
                ['CARD_POS', t.checkout.card, t.checkout.cardHint],
              ] as const
            )
              .filter(([value]) => methods.includes(value))
              .map(([value, label, hint]) => (
                <Ease key={value}>
                  <label className={styles.option}>
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={value}
                      checked={values.paymentMethod === value}
                      onChange={() => set('paymentMethod', value)}
                    />
                    <span>
                      <span className={styles.optionLabel}>{label}</span>
                      <span className={styles.hint}>{hint}</span>
                    </span>
                  </label>
                </Ease>
              ))}
          </Presence>
        </fieldset>
      </div>

      <aside className={styles.aside}>
        <OrderSummary
          subtotalCents={quote?.subtotalCents ?? cart.subtotalCents}
          discountCents={quote?.discountCents}
          deliveryCents={quote?.deliveryCents}
          freeDeliveryFromCents={quote?.freeDeliveryFromCents}
          totalCents={quote?.totalCents ?? cart.subtotalCents}
        >
          <ul className={styles.items}>
            {cart.lines.map((l) => (
              <li key={l.variantId}>
                <span>
                  {localName(l.name, l.nameSq, locale)}
                  <span className={styles.hint}>
                    {' '}
                    {l.size} · {colorName(l.color, locale)} × {l.quantity}
                  </span>
                </span>
                <span>{formatPrice(l.priceCents * l.quantity)}</span>
              </li>
            ))}
          </ul>
        </OrderSummary>
        <PromoCodeField quote={quote} />
        <Collapse>
          {failure && (
            <div role="alert" className={`message ${styles.alert}`} data-tone="danger">
              <p>{failure.message}</p>
              {failure.toBag && <Link href={href('/cart')}>{t.checkout.backToBag}</Link>}
            </div>
          )}
        </Collapse>
        <button
          type="submit"
          className={`btn btn-dark btn-lg ${styles.submit}`}
          disabled={submitting}
          aria-busy={submitting}
        >
          {submitting ? t.checkout.placing : t.checkout.placeOrder}
        </button>
      </aside>
    </form>
  );
}
