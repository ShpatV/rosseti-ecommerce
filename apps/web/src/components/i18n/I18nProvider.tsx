'use client';

import { createContext, useContext, useMemo } from 'react';
import { defaultLocale, type Locale } from '@/i18n/config';
import { getDictionary } from '@/i18n/dictionaries';
import { localizePath } from '@/i18n/paths';

const LocaleContext = createContext<Locale>(defaultLocale);

/** Makes the page's language available to client components. */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

/** Dictionary and link helper for the current language (English without a provider). */
export function useI18n() {
  const locale = useContext(LocaleContext);
  return useMemo(
    () => ({
      locale,
      t: getDictionary(locale),
      href: (path: string) => localizePath(path, locale),
    }),
    [locale],
  );
}
