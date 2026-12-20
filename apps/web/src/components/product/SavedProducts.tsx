'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import type { Locale } from '@/i18n/config';
import { api } from '@/lib/api';
import type { ProductSummary } from '@/lib/catalog';
import { localizeCard } from '@/lib/localized';
import { RECENT, WISHLIST, useSlugList } from '@/lib/saved';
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

function Skeleton({ count }: { count: number }) {
  return (
    <ul className={grid.grid} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className={styles.skeleton} />
      ))}
    </ul>
  );
}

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

  if (!hydrated) return <Skeleton count={4} />;

  if (!slugs.length) {
    return (
      <div className={styles.empty}>
        <p>{t.wishlist.empty}</p>
        <Link href={href('/shop')} className="btn btn-dark">
          {t.wishlist.browse}
        </Link>
      </div>
    );
  }
  if (failed) {
    return (
      <div className={styles.empty} role="alert">
        <p>{t.wishlist.failed}</p>
        <button type="button" className="btn btn-outline" onClick={load}>
          {t.wishlist.retry}
        </button>
      </div>
    );
  }
  if (!cards) return <Skeleton count={Math.min(slugs.length, 8)} />;

  const visible = cards.filter((c) => slugs.includes(c.slug));
  return (
    <>
      {pruned && (
        <p className={styles.notice} role="status">
          {t.wishlist.gone}
        </p>
      )}
      <ul className={grid.grid}>
        {visible.map((p) => (
          <li key={p.slug}>
            {/* The card's filled heart removes it from the list. */}
            <ProductCard product={toCard(p, locale)} locale={locale} />
          </li>
        ))}
      </ul>
    </>
  );
}

/** Records this product and shows up to four others viewed before it. */
export function RecentlyViewed({ current }: { current: string }) {
  const { t, locale } = useI18n();
  const [cards, setCards] = useState<ProductSummary[]>([]);

  useEffect(() => {
    const before = RECENT.get().filter((s) => s !== current);
    RECENT.add(current);
    if (!before.length) return;
    let live = true;
    fetchCards(before.slice(0, 4))
      .then((found) => live && setCards(found))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [current]);

  if (!cards.length) return null;
  return (
    <section className={styles.section} aria-labelledby="recently-viewed">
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
