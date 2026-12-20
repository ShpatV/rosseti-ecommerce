'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { formatPrice } from '@/lib/money';
import styles from './AddedToBag.module.css';

export interface AddedItem {
  name: string;
  size: string;
  color: string;
  priceCents: number;
  imageUrl?: string;
}

/** Slide-in confirmation after "Add to bag": side panel on desktop, bottom sheet on phones. */
export function AddedToBag({
  item,
  count,
  onClose,
}: {
  item: AddedItem;
  count: number;
  onClose: () => void;
}) {
  const { t, href } = useI18n();
  const first = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Keep Tab inside the panel while it is open.
      if (e.key === 'Tab' && panel.current) {
        const items = panel.current.querySelectorAll<HTMLElement>('a[href], button');
        const firstEl = items[0];
        const lastEl = items[items.length - 1];
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl?.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  // On <body>, above the sticky header and outside any animated page wrapper.
  return createPortal(
    <div className={styles.root}>
      <div className={styles.backdrop} data-testid="added-backdrop" onClick={onClose} />
      <div
        ref={panel}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="added-title"
      >
        <div className={styles.head}>
          <h2 id="added-title">
            <span aria-hidden className={styles.check}>
              ✓
            </span>{' '}
            {t.bag.addedTitle}
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t.bag.close}>
            ×
          </button>
        </div>
        <div className={styles.item}>
          <div className={styles.thumb}>
            {item.imageUrl && (
              <Image
                src={item.imageUrl}
                alt=""
                fill
                sizes="80px"
                unoptimized={item.imageUrl.endsWith('.svg')}
              />
            )}
          </div>
          <div>
            <p className={styles.name}>{item.name}</p>
            <p className={styles.meta}>
              {item.size} · {item.color}
            </p>
            <p>{formatPrice(item.priceCents)}</p>
          </div>
        </div>
        <div className={styles.actions}>
          <Link href={href('/checkout')} className="btn btn-dark">
            {t.bag.checkout}
          </Link>
          <Link href={href('/cart')} className="btn btn-outline">
            {format(t.bag.viewBag, { count })}
          </Link>
          <button ref={first} type="button" className={styles.continue} onClick={onClose}>
            {t.bag.continueShopping}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
