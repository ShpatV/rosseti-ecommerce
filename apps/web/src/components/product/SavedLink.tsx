'use client';

import { useI18n } from '@/components/i18n/I18nProvider';
import { IconAction } from '@/components/ui/IconAction';
import { plural } from '@/i18n/dictionaries';
import { WISHLIST, useSlugList } from '@/lib/saved';

/** Header link to saved items: a heart with a count once something is saved. */
export function SavedLink({ className, withLabel }: { className?: string; withLabel?: boolean }) {
  const { t, href } = useI18n();
  const count = useSlugList(WISHLIST).length;
  return (
    <IconAction
      href={href('/wishlist')}
      icon="heart"
      text={t.nav.saved}
      label={count > 0 ? plural(count, t.nav.savedOne, t.nav.savedOther) : t.nav.saved}
      count={count}
      withLabel={withLabel}
      className={className}
      prefetch={false}
    />
  );
}
