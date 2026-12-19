import { defaultLocale, isLocale, locales, type Locale } from './config';

/** Splits `/sq/shop` into `{ locale: 'sq', path: '/shop' }`. Unprefixed paths are English. */
export function stripLocale(pathname: string): { locale: Locale; path: string } {
  const segment = pathname.split('/')[1];
  if (isLocale(segment)) {
    return { locale: segment, path: pathname.slice(segment.length + 1) || '/' };
  }
  return { locale: defaultLocale, path: pathname };
}

/**
 * Internal path for a language: English keeps the clean URL, Albanian gets /sq.
 * External URLs, protocol-relative URLs and anchors are returned untouched.
 */
export function localizePath(href: string, locale: Locale): string {
  if (!href.startsWith('/') || href.startsWith('//')) return href;
  const { path } = stripLocale(href);
  if (locale === defaultLocale) return path;
  if (path === '/') return `/${locale}`;
  if (path.startsWith('/?')) return `/${locale}${path.slice(1)}`;
  return `/${locale}${path}`;
}

/** Canonical URL for this language plus hreflang alternates for search engines. */
export function alternatesFor(path: string, locale: Locale) {
  const languages: Record<string, string> = {};
  for (const l of locales) languages[l] = localizePath(path, l);
  languages['x-default'] = localizePath(path, defaultLocale);
  return { canonical: localizePath(path, locale), languages };
}
