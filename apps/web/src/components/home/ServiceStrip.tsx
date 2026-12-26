import Link from 'next/link';
import { Banknote, MapPin, RefreshCw, Truck, type LucideIcon } from 'lucide-react';
import type { Locale } from '@/i18n/config';
import { format, type Dictionary } from '@/i18n/dictionaries';
import { translator } from '@/i18n/server';
import type { CheckoutOptions } from '@/lib/checkout';
import { formatPrice } from '@/lib/money';
import type { InfoPageLink } from '@/lib/pages';
import { mapLink, type PublicShopProfile } from '@/lib/shop';
import styles from './ServiceStrip.module.css';

interface Fact {
  icon: LucideIcon;
  title: string;
  text: string;
  /** Localized path, or a full address for another site. */
  href?: string;
}

function deliveryText(o: CheckoutOptions, t: Dictionary) {
  if (o.feeCents === 0) return t.home.deliveryFree;
  const fee = formatPrice(o.feeCents);
  return o.freeFromCents > 0
    ? format(t.home.deliveryFeeFree, { fee, from: formatPrice(o.freeFromCents) })
    : format(t.home.deliveryFee, { fee });
}

function paymentText(o: CheckoutOptions, t: Dictionary) {
  const card = o.paymentMethods.includes('CARD_POS');
  if (!o.paymentMethods.includes('COD')) return card ? t.home.payCard : null;
  return card ? t.home.payBoth : t.home.payCash;
}

/**
 * What shoppers ask before they buy: delivery, payment, returns and where to
 * try it on. Everything comes from the shop settings, so it never promises
 * something the checkout does not do.
 */
export function ServiceStrip({
  options,
  pages,
  shop,
  locale,
}: {
  options: CheckoutOptions | null;
  pages: InfoPageLink[];
  shop: PublicShopProfile | null;
  locale?: Locale;
}) {
  const { t, href } = translator(locale);
  const page = (slug: string) =>
    pages.some((p) => p.slug === slug) ? href(`/pages/${slug}`) : undefined;
  const payment = options && paymentText(options, t);
  const facts: Fact[] = [];
  if (options) {
    facts.push({
      icon: Truck,
      title: t.home.delivery,
      text: deliveryText(options, t),
      href: page('delivery'),
    });
  }
  if (payment) {
    facts.push({
      icon: Banknote,
      title: t.home.payment,
      text: payment,
      href: page('delivery'),
    });
  }
  if (page('returns')) {
    facts.push({
      icon: RefreshCw,
      title: t.home.returns,
      text: t.home.returnsText,
      href: page('returns'),
    });
  }
  facts.push({
    icon: MapPin,
    title: t.home.tryOn,
    text: shop?.address || 'Albi Mall, Kati III',
    href: mapLink(shop),
  });

  return (
    <section aria-label={t.home.services} className={styles.strip}>
      <ul className={styles.list}>
        {facts.map(({ icon: Mark, title, text, href: to }) => {
          const body = (
            <>
              <Mark size={22} strokeWidth={1.4} aria-hidden className={styles.icon} />
              <span className={styles.copy}>
                <span className={styles.title}>{title}</span>
                <span className={styles.text}>{text}</span>
              </span>
            </>
          );
          return (
            <li key={title}>
              {!to ? (
                <div className={styles.fact}>{body}</div>
              ) : to.startsWith('https:') ? (
                <a href={to} target="_blank" rel="noopener noreferrer" className={styles.fact}>
                  {body}
                </a>
              ) : (
                <Link href={to} className={styles.fact}>
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
