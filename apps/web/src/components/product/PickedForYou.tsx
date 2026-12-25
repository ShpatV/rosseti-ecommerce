'use client';

import { useEffect, useState } from 'react';
import { ProductGridSkeleton } from '@/components/catalog/ProductGridSkeleton';
import { ProductRail } from '@/components/home/ProductRail';
import { useI18n } from '@/components/i18n/I18nProvider';
import { api } from '@/lib/api';
import type { ProductSummary } from '@/lib/catalog';
import { localizeCard } from '@/lib/localized';
import { useRecent } from '@/lib/saved';

const MAX_VIEWED = 8;
const NONE: string[] = [];

/**
 * Products like the ones this shopper opened last. The history lives in the
 * browser, so it works without an account; new visitors, and those who did not
 * allow personal suggestions, see nothing here.
 */
export function PickedForYou({
  current,
  exclude = NONE,
}: {
  /** The product on this page: it counts as the newest view. */
  current?: string;
  /** Products already shown on the page. */
  exclude?: string[];
}) {
  const { t, locale } = useI18n();
  const before = useRecent().filter((s) => s !== current);
  // On a first product page "You may also like" already says it all.
  const viewed = before.length ? [...(current ? [current] : []), ...before] : [];
  const key = viewed.slice(0, MAX_VIEWED).join(',');
  const [picks, setPicks] = useState<{ key: string; items: ProductSummary[] }>();

  useEffect(() => {
    if (!key) return;
    let live = true;
    api<ProductSummary[]>(`/v1/recommendations?recent=${encodeURIComponent(key)}`)
      .catch(() => [])
      .then((items) => live && setPicks({ key, items }));
    return () => {
      live = false;
    };
  }, [key]);

  if (!key) return null;
  if (picks?.key !== key) {
    // Holds the space, so the page doesn't jump when the products arrive.
    return (
      <section className="container section" aria-hidden>
        <div className="section-head">
          <h2>{t.product.pickedForYou}</h2>
        </div>
        <ProductGridSkeleton count={4} />
      </section>
    );
  }

  const items = picks.items.filter((p) => !exclude.includes(p.slug));
  const category = items[0]?.category?.slug;
  return (
    <ProductRail
      title={t.product.pickedForYou}
      href={category ? `/shop/${category}` : '/shop'}
      products={items.map((p) => localizeCard(p, locale))}
      locale={locale}
    />
  );
}
