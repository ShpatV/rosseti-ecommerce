'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Ease, Presence } from '@/components/ui/Presence';
import type { Locale } from '@/i18n/config';
import { api } from '@/lib/api';
import type { ProductSummary } from '@/lib/catalog';
import { localizeCard } from '@/lib/localized';
import { CONSENT_EVENT, hasConsent } from '@/lib/consent';
import { RECENT, WISHLIST, useRecent, useSlugList } from '@/lib/saved';
import { ProductGridSkeleton } from '@/components/catalog/ProductGridSkeleton';
import { ProductCard } from './ProductCard';
import grid from '@/components/catalog/ProductGrid.module.css';
import styles from './SavedProducts.module.css';

const fetchCards = (slugs: string[]) =>
  api<ProductSummary[]>(`/v1/product-cards?slugs=${encodeURIComponent(slugs.join(','))}`);

const toCard = (p: ProductSummary, locale: Locale) => ({
  slug: p.slug,
  name: localizeCard(p, locale).name,
  priceCents: p.priceCents,
  imageUrl: p.imageUrl ?? '/placeholder.svg',
  hoverImageUrl: p.hoverImageUrl ?? undefined,
  inStock: p.inStock,
});

/** The saved-items page: live prices and availability for what this browser saved. */
export function WishlistView() {
  const { t, href, locale } = useI18n();
  const slugs = useSlugList(WISHLIST);
  const [cards, setCards] = useState<ProductSummary[]>();
  const [failed, setFailed] = useState(false);
  const [pruned, setPruned] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const load = useCallback(() => {
    const wanted = WISHLIST.get().slice(0, 24);
    setFailed(false);
    if (!wanted.length) {
      setCards([]);
      return;
    }
    fetchCards(wanted)
      .then((found) => {
        if (found.length < wanted.length) {
          WISHLIST.keep(found.map((f) => f.slug));
          setPruned(true);
        }
        setCards(found);
      })
      .catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    setHydrated(true);
    load();
  }, [load]);

  if (!hydrated) return <ProductGridSkeleton count={4} />;

  if (!slugs.length) {
    return (
      <div className={`${styles.empty} rise-in`}>
        <p>{t.wishlist.empty}</p>
        <Link href={href('/shop')} className="btn btn-dark">
          {t.wishlist.browse}
        </Link>
      </div>
    );
  }
  if (failed) {
    return (
      <div className={`${styles.empty} fade-in`} role="alert">
        <p>{t.wishlist.failed}</p>
        <button type="button" className="btn btn-outline" onClick={load}>
          {t.wishlist.retry}
        </button>
      </div>
    );
  }
  if (!cards) return <ProductGridSkeleton count={Math.min(slugs.length, 8)} />;

  const visible = cards.filter((c) => slugs.includes(c.slug));
  return (
    <div className="fade-in">
      {pruned && (
        <p className={styles.notice} role="status">
          {t.wishlist.gone}
        </p>
      )}
      <ul className={grid.grid}>
        <Presence>
          {visible.map((p) => (
            <Ease key={p.slug} as="li" kind="fade">
              {/* The card's filled heart removes it from the list. */}
              <ProductCard product={toCard(p, locale)} locale={locale} />
            </Ease>
          ))}
        </Presence>
      </ul>
    </div>
  );
}

/** Live cards for a list of slugs; empty while loading and when it fails. */
function useCards(slugs: string[]): ProductSummary[] {
  const [cards, setCards] = useState<ProductSummary[]>([]);
  const key = slugs.join(',');
  useEffect(() => {
    if (!key) {
      setCards([]);
      return;
    }
    let live = true;
    fetchCards(key.split(','))
      .then((found) => live && setCards(found))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [key]);
  return cards;
}

/** Records this product (with permission) and shows up to four others viewed before it. */
export function RecentlyViewed({ current }: { current: string }) {
  const { t, locale } = useI18n();
  const cards = useCards(
    useRecent()
      .filter((s) => s !== current)
      .slice(0, 4),
  );

  useEffect(() => {
    const remember = () => {
      if (hasConsent('marketing')) RECENT.add(current);
    };
    remember();
    // Allowed while on this page: start with this product.
    window.addEventListener(CONSENT_EVENT, remember);
    return () => window.removeEventListener(CONSENT_EVENT, remember);
  }, [current]);

  if (!cards.length) return null;
  return (
    <section className={`${styles.section} fade-in`} aria-labelledby="recently-viewed">
      <h2 id="recently-viewed" className={styles.heading}>
        {t.product.recentlyViewed}
      </h2>
      <ul className={grid.grid}>
        {cards.map((p) => (
          <li key={p.slug}>
            <ProductCard product={toCard(p, locale)} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
