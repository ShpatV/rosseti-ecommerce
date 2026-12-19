import Link from 'next/link';
import type { Locale } from '@/i18n/config';
import { translator } from '@/i18n/server';

export function Pagination(props: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  locale?: Locale;
}) {
  const { page, totalPages, hrefFor } = props;
  const { t } = translator(props.locale);
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label={t.catalog.pagination}
      style={{
        display: 'flex',
        gap: 'var(--space-4)',
        justifyContent: 'center',
        padding: 'var(--space-8) 0',
      }}
    >
      {page > 1 && (
        <Link href={hrefFor(page - 1)} rel="prev">
          {t.catalog.previous}
        </Link>
      )}
      <span aria-current="page">{page}</span>
      <span aria-hidden>/ {totalPages}</span>
      {page < totalPages && (
        <Link href={hrefFor(page + 1)} rel="next">
          {t.catalog.next}
        </Link>
      )}
    </nav>
  );
}
