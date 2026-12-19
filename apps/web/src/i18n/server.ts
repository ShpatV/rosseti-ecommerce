import { getDictionary } from './dictionaries';
import { defaultLocale, type Locale } from './config';
import { localizePath } from './paths';

/** For server components: the dictionary plus a link helper for the given locale. */
export function translator(locale: Locale = defaultLocale) {
  return { locale, t: getDictionary(locale), href: (path: string) => localizePath(path, locale) };
}
