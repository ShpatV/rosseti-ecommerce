'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '@/components/i18n/I18nProvider';
import { Icon } from '@/components/ui/Icon';
import { playOut } from '@/components/ui/motion';
import { format } from '@/i18n/dictionaries';
import { colorName } from '@/lib/color-names';
import { Price } from './Price';
import styles from './AddedToBag.module.css';

export interface AddedItem {
  name: string;
  size: string;
  color: string;
  priceCents: number;
  wasPriceCents?: number | null;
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
  const { t, href, locale } = useI18n();
  const first = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const close = useRef<() => void>(undefined);

  /** Slides back to where it came from, then closes. */
  const leave = () =>
    playOut(
      [
        [
          panel.current,
          {
            transform: window.matchMedia?.('(min-width: 768px)').matches
              ? 'translateX(100%)'
              : 'translateY(100%)',
          },
        ],
        [backdrop.current, { opacity: 0 }],
      ],
      onClose,
    );
  useEffect(() => {
    close.current = leave;
  });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close.current?.();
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
  }, []);

  // On <body>, above the sticky header and outside any animated page wrapper.
  return createPortal(
    <div className={styles.root}>
      <div
        ref={backdrop}
        className={styles.backdrop}
        data-testid="added-backdrop"
        onClick={leave}
      />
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
              <Icon name="check" size={16} />
            </span>
            {t.bag.addedTitle}
          </h2>
          <button type="button" className={styles.close} onClick={leave} aria-label={t.bag.close}>
            <Icon name="close" size={22} />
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
              {item.size} · {colorName(item.color, locale)}
            </p>
            <p>
              <Price
                priceCents={item.priceCents}
                wasPriceCents={item.wasPriceCents}
                locale={locale}
              />
            </p>
          </div>
        </div>
        <div className={styles.actions}>
          <Link href={href('/checkout')} className="btn btn-dark btn-lg">
            {t.bag.checkout}
          </Link>
          <Link href={href('/cart')} className="btn btn-outline btn-lg">
            {format(t.bag.viewBag, { count })}
          </Link>
          <button ref={first} type="button" className={styles.continue} onClick={leave}>
            {t.bag.continueShopping}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
