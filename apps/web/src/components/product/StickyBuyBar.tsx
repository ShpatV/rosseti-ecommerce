'use client';

import { useEffect, useState } from 'react';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Price } from './Price';
import styles from './StickyBuyBar.module.css';

/**
 * Phones: once the size picker scrolls out of view, a slim bar keeps the price and a
 * "Select a size" button in reach that brings the picker back.
 */
export function StickyBuyBar({
  targetId,
  name,
  priceCents,
  wasPriceCents,
}: {
  targetId: string;
  name: string;
  priceCents: number;
  wasPriceCents?: number | null;
}) {
  const { t, locale } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setVisible(!e!.isIntersecting));
    io.observe(target);
    return () => io.disconnect();
  }, [targetId]);

  return (
    <div
      className={styles.bar}
      data-testid="sticky-buy"
      data-visible={visible}
      data-bottom-bar={visible || undefined}
      aria-hidden={!visible}
    >
      <div className={styles.text}>
        <span className={styles.name}>{name}</span>
        <span>
          <Price priceCents={priceCents} wasPriceCents={wasPriceCents} locale={locale} />
        </span>
      </div>
      <button
        type="button"
        className="btn btn-dark"
        tabIndex={visible ? 0 : -1}
        onClick={() => {
          const target = document.getElementById(targetId);
          target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target?.querySelector<HTMLElement>('input, button')?.focus({ preventScroll: true });
        }}
      >
        {t.product.selectSize}
      </button>
    </div>
  );
}
