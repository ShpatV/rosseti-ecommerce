export const locales = ['en', 'sq'] as const;
export type Locale = (typeof locales)[number];

/** English first; Albanian is served under /sq. */
export const defaultLocale: Locale = 'en';

/** Remembers the shopper's language choice (set by the language switcher). */
export const LOCALE_COOKIE = 'rks_locale';

export const localeNames: Record<Locale, string> = { en: 'English', sq: 'Shqip' };

export const isLocale = (value: unknown): value is Locale =>
  typeof value === 'string' && (locales as readonly string[]).includes(value);
