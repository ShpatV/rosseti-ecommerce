'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { format } from '@/i18n/dictionaries';
import { WISHLIST, useSlugList } from '@/lib/saved';
import styles from './WishlistButton.module.css';

/** Heart toggle. Saved items live in this browser, so no account is needed. */
export function WishlistButton({
  slug,
  name,
  variant = 'inline',
}: {
  slug: string;
  name: string;
  variant?: 'inline' | 'overlay';
}) {
  const { t } = useI18n();
  const saved = useSlugList(WISHLIST).includes(slug);
  return (
    <button
      type="button"
      className={`${styles.heart} ${variant === 'overlay' ? styles.overlay : ''}`}
      aria-pressed={saved}
      aria-label={format(saved ? t.product.unsave : t.product.save, { name })}
      onClick={(e) => {
        // Inside a card link: save without opening the product.
        e.preventDefault();
        e.stopPropagation();
        WISHLIST.toggle(slug);
      }}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden focusable="false">
        <path d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1Z" />
      </svg>
    </button>
  );
}
