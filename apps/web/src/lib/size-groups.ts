import type { Facet } from './catalog';

const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL'];

export type SizeGroupKind = 'letter' | 'numeric' | 'other';

/** Sizes grouped like a size chart: S–XXL, then EU numbers (suits, shoes), then the rest. */
export function groupSizes(sizes: Facet[]): { kind: SizeGroupKind; sizes: Facet[] }[] {
  const letter: Facet[] = [];
  const numeric: Facet[] = [];
  const other: Facet[] = [];
  for (const s of sizes) {
    const v = s.value.trim().toUpperCase();
    if (LETTERS.includes(v)) letter.push(s);
    else if (/^\d{1,3}([.,]5)?$/.test(v)) numeric.push(s);
    else other.push(s);
  }
  letter.sort(
    (a, b) => LETTERS.indexOf(a.value.toUpperCase()) - LETTERS.indexOf(b.value.toUpperCase()),
  );
  numeric.sort(
    (a, b) => parseFloat(a.value.replace(',', '.')) - parseFloat(b.value.replace(',', '.')),
  );
  return (
    [
      { kind: 'letter', sizes: letter },
      { kind: 'numeric', sizes: numeric },
      { kind: 'other', sizes: other },
    ] as const
  ).filter((g) => g.sizes.length > 0) as { kind: SizeGroupKind; sizes: Facet[] }[];
}
