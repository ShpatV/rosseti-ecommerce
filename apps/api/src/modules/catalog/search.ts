/** Words that do not help to find a product (folded). */
const FILLER = new Set('a an and the of for with in i e te se me per dhe nga ne nje'.split(' '));

/** Other words for what products are saved with, folded: Albanian colours and everyday clothing names. */
const SYNONYMS: Record<string, string[]> = {
  zi: ['black'],
  zeze: ['black'],
  zeza: ['black'],
  bardhe: ['white'],
  bardha: ['white'],
  blu: ['blue', 'navy'],
  kalter: ['blue'],
  kaltert: ['blue'],
  kuqe: ['red'],
  kuq: ['red'],
  bordo: ['burgundy', 'wine'],
  kafe: ['brown', 'chocolate'],
  gri: ['grey', 'gray', 'charcoal'],
  hiri: ['grey', 'gray'],
  bezhe: ['beige'],
  krem: ['cream', 'ivory', 'ecru'],
  gjelber: ['green'],
  jeshile: ['green'],
  verdhe: ['yellow'],
  roze: ['pink'],
  kamel: ['camel'],
  portokalli: ['orange'],
  vjollce: ['purple'],
  bluze: ['triko', 'polo', 'knit'],
  pulover: ['triko', 'knit'],
  xhemper: ['triko', 'knit'],
  sako: ['xhaket', 'blazer'],
  sweater: ['knit', 'triko'],
  jumper: ['knit', 'triko'],
};

/** Endings cut from longer words, so "kemisha" and "shirts" find "këmishë" and "shirt". */
const ENDINGS = ['ave', 'eve', 'at', 'et', 'it', 'in', 'es', 'a', 'e', 'i', 'u', 's'];
const MIN_STEM = 4;

/** Lower case without diacritics: shoppers rarely type ë and ç. Same rule as FOLD_SQL. */
export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function stem(w: string): string {
  if (/\d/.test(w)) return w;
  const end = ENDINGS.find((x) => w.endsWith(x) && w.length - x.length >= MIN_STEM);
  return end ? w.slice(0, -end.length) : w;
}

export interface SearchTerm {
  /** LIKE patterns, any of which counts. The text searched has a space around every word. */
  patterns: string[];
  /** For the typo-tolerant second try; null for short words, which must match as they are. */
  fuzzy: string | null;
}

/** One term per meaningful word; a product must match all of them, in any order. */
export function searchTerms(q: string): SearchTerm[] {
  const all = fold(q).match(/[a-z0-9]+/g) ?? [];
  const useful = all.filter((w) => !FILLER.has(w));
  return (useful.length ? useful : all).slice(0, 8).map((w) => ({
    patterns: [
      // Very short words ("xl", "zi") only as whole words, longer ones from their start.
      w.length <= 2 ? `% ${w} %` : `% ${stem(w)}%`,
      ...(SYNONYMS[w] ?? []).map((c) => `% ${c}%`),
    ],
    fuzzy: w.length >= 4 && !/\d/.test(w) ? w : null,
  }));
}
