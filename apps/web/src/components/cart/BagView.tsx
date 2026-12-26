'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import { Collapse, Ease, Presence } from '@/components/ui/Presence';
import { format } from '@/i18n/dictionaries';
import { MAX_QTY_PER_ITEM } from '@/lib/cart';
import { colorName } from '@/lib/color-names';
import { localName } from '@/lib/localized';
import { Price } from '@/components/product/Price';
import { useCart } from './CartProvider';
import { useQuote } from './useQuote';
import { OrderSummary } from './OrderSummary';
import { PromoCodeField } from './PromoCodeField';
import styles from './BagView.module.css';

/** The bag page: edit quantities, see live totals, go to checkout. */
export function BagView() {
  const { t, href, locale } = useI18n();
  const { cart, ready, setQuantity, remove } = useCart();
  const { quote, notices } = useQuote();

  if (!ready) return <div className={styles.placeholder} aria-hidden />;

  if (!cart.lines.length) {
    return (
      <div className="empty-state rise-in">
        {notices.removed.length > 0 && (
          <p role="status">{format(t.bag.removed, { names: notices.removed.join(', ') })}</p>
        )}
        <p className="empty-title">{t.bag.empty}</p>
        <Link href={href('/shop')} className="btn btn-dark">
          {t.bag.continueShopping}
        </Link>
        <Link href={href('/shop?sort=newest')} className={styles.emptyLink}>
          {t.nav.newIn}
        </Link>
        <Link href={href('/wishlist')} className={styles.emptyLink}>
          {t.wishlist.title}
        </Link>
      </div>
    );
  }

  const blocked = notices.soldOut.length > 0;
  return (
    <div className={`${styles.layout} fade-in`}>
      <div>
        <Collapse>
          {notices.removed.length > 0 && (
            <p role="status" className={`message ${styles.notice}`}>
              {format(t.bag.removed, { names: notices.removed.join(', ') })}
            </p>
          )}
        </Collapse>
        <ul className={styles.lines}>
          <Presence>
            {cart.lines.map((l) => {
              const name = localName(l.name, l.nameSq, locale);
              const soldOut = notices.soldOut.includes(l.variantId);
              const productHref = l.slug ? href(`/products/${l.slug}`) : undefined;
              return (
                <Ease key={l.variantId} as="li" aria-label={name} className={styles.line}>
                  <div className={styles.thumb}>
                    <Image
                      src={l.imageUrl ?? '/placeholder.svg'}
                      alt=""
                      fill
                      sizes="96px"
                      unoptimized={(l.imageUrl ?? '/placeholder.svg').endsWith('.svg')}
                    />
                  </div>
                  <div className={styles.info}>
                    <h2 className={styles.name}>
                      {productHref ? <Link href={productHref}>{name}</Link> : name}
                    </h2>
                    <p className={styles.meta}>
                      {l.size} · {colorName(l.color, locale)}
                    </p>
                    <Collapse>{soldOut && <p className={styles.warn}>{t.bag.soldOut}</p>}</Collapse>
                    <Collapse>
                      {!soldOut && notices.priceChanged.includes(l.variantId) && (
                        <p className={styles.note}>{t.bag.priceChanged}</p>
                      )}
                    </Collapse>
                    <div className={styles.controls}>
                      <div className={styles.stepper}>
                        <button
                          type="button"
                          aria-label={t.bag.decrease}
                          onClick={() => setQuantity(l.variantId, l.quantity - 1)}
                        >
                          <Icon name="minus" size={16} />
                        </button>
                        <output role="status" aria-label={t.bag.quantity}>
                          {l.quantity}
                        </output>
                        <button
                          type="button"
                          aria-label={t.bag.increase}
                          disabled={l.quantity >= MAX_QTY_PER_ITEM || soldOut}
                          onClick={() => setQuantity(l.variantId, l.quantity + 1)}
                        >
                          <Icon name="plus" size={16} />
                        </button>
                      </div>
                      <button
                        type="button"
                        className={styles.remove}
                        aria-label={format(t.bag.remove, { name })}
                        onClick={() => remove(l.variantId)}
                      >
                        <Icon name="close" size={18} />
                      </button>
                    </div>
                  </div>
                  <p className={styles.price}>
                    <Price
                      priceCents={l.priceCents * l.quantity}
                      wasPriceCents={l.wasPriceCents && l.wasPriceCents * l.quantity}
                      locale={locale}
                    />
                  </p>
                </Ease>
              );
            })}
          </Presence>
        </ul>
      </div>
      <aside className={styles.aside}>
        <OrderSummary
          subtotalCents={quote?.subtotalCents ?? cart.subtotalCents}
          discountCents={quote?.discountCents}
          deliveryCents={quote?.deliveryCents}
          freeDeliveryFromCents={quote?.freeDeliveryFromCents}
          totalCents={quote?.totalCents ?? cart.subtotalCents}
        />
        <PromoCodeField quote={quote} />
        <Collapse>
          {!blocked && (
            <Link href={href('/checkout')} className={`btn btn-dark btn-lg ${styles.cta}`}>
              {t.bag.checkout}
            </Link>
          )}
        </Collapse>
        <p className="eyebrow">{t.bag.paymentNote}</p>
      </aside>
    </div>
  );
}
