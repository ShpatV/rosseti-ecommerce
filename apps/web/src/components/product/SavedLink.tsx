'use client';

import Link from 'next/link';
import { useI18n } from '@/components/i18n/I18nProvider';
import { WISHLIST, useSlugList } from '@/lib/saved';

/** Header link to saved items, with a count once something is saved. */
export function SavedLink({ className }: { className?: string }) {
  const { t, href } = useI18n();
  const count = useSlugList(WISHLIST).length;
  return (
    <Link href={href('/wishlist')} className={className} prefetch={false}>
      {t.nav.saved}
      {count > 0 ? ` (${count})` : ''}
    </Link>
  );
}
