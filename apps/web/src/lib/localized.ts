import type { Locale } from '@/i18n/config';

// The API returns English and Albanian copy side by side, so one CDN-cached
// response serves every locale. These pick the right copy for the page; an
// empty Albanian field falls back to the English one.

interface Named {
  name: string;
  nameSq?: string | null;
}

const pick = (en: string, sq: string | null | undefined, locale: Locale) => {
  const s = sq?.trim();
  return locale === 'sq' && s ? s : en;
};

const pickOptional = (en: string | null, sq: string | null | undefined, locale: Locale) => {
  const s = sq?.trim();
  return locale === 'sq' && s ? s : en;
};

/** Product name for the page, for bag lines and order items that carry both. */
export const localName = (name: string, nameSq: string | null | undefined, locale: Locale) =>
  pick(name, nameSq, locale);

export function localizeCategory<T extends Named>(c: T | null, locale: Locale): T | null {
  return c ? { ...c, name: pick(c.name, c.nameSq, locale) } : null;
}

export function localizeTree<T extends Named & { children: T[] }>(nodes: T[], locale: Locale): T[] {
  return nodes.map((n) => ({
    ...n,
    name: pick(n.name, n.nameSq, locale),
    children: localizeTree(n.children, locale),
  }));
}

export function localizeCard<T extends Named & { category: Named | null }>(
  p: T,
  locale: Locale,
): T {
  if (locale === 'en') return p;
  return {
    ...p,
    name: pick(p.name, p.nameSq, locale),
    category: localizeCategory(p.category, locale),
  };
}

interface ProductCopy extends Named {
  description: string | null;
  descriptionSq?: string | null;
  details: string | null;
  detailsSq?: string | null;
  category: Named | null;
  images: { url: string; alt: string }[];
}

export function localizeProduct<T extends ProductCopy>(p: T, locale: Locale): T {
  if (locale === 'en') return p;
  const name = pick(p.name, p.nameSq, locale);
  return {
    ...p,
    name,
    description: pickOptional(p.description, p.descriptionSq, locale),
    details: pickOptional(p.details, p.detailsSq, locale),
    category: localizeCategory(p.category, locale),
    // Alt text that is just the English name gets the Albanian one; anything
    // more specific an admin wrote stays as written.
    images: p.images.map((img) => (img.alt === p.name ? { ...img, alt: name } : img)),
  };
}
