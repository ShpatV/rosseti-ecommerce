import type { Locale } from '@/i18n/config';

interface Named {
  name: string;
  nameSq?: string | null;
}

/** The category's name for this locale: Albanian under /sq when set, else English. */
function nameFor(c: Named, locale: Locale): string {
  const sq = c.nameSq?.trim();
  return locale === 'sq' && sq ? sq : c.name;
}

export function localizeCategory<T extends Named>(c: T | null, locale: Locale): T | null {
  return c ? { ...c, name: nameFor(c, locale) } : null;
}

export function localizeTree<T extends Named & { children: T[] }>(nodes: T[], locale: Locale): T[] {
  return nodes.map((n) => ({
    ...n,
    name: nameFor(n, locale),
    children: localizeTree(n.children, locale),
  }));
}
