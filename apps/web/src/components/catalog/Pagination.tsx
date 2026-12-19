import Link from 'next/link';

export function Pagination(props: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
}) {
  const { page, totalPages, hrefFor } = props;
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label="Pagination"
      style={{
        display: 'flex',
        gap: 'var(--space-4)',
        justifyContent: 'center',
        padding: 'var(--space-8) 0',
      }}
    >
      {page > 1 && (
        <Link href={hrefFor(page - 1)} rel="prev">
          Previous
        </Link>
      )}
      <span aria-current="page">{page}</span>
      <span aria-hidden>/ {totalPages}</span>
      {page < totalPages && (
        <Link href={hrefFor(page + 1)} rel="next">
          Next
        </Link>
      )}
    </nav>
  );
}
