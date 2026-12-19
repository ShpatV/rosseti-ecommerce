'use client';

import { usePathname } from 'next/navigation';
import { LOCALE_COOKIE, localeNames, locales } from '@/i18n/config';
import { localizePath, stripLocale } from '@/i18n/paths';
import { useI18n } from './I18nProvider';
import styles from './LanguageSwitcher.module.css';

/**
 * EN / SQ links to the same page in the other language. Plain links (full
 * page load) so <html lang> and metadata switch too; the query string is kept.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const { path } = stripLocale(usePathname() ?? '/');
  return (
    <nav aria-label={t.nav.language} className={`${styles.switcher} ${className ?? ''}`}>
      {locales.map((l) => {
        const href = localizePath(path, l);
        return (
          <a
            key={l}
            href={href}
            hrefLang={l}
            lang={l}
            aria-label={localeNames[l]}
            aria-current={l === locale ? 'true' : undefined}
            className={styles.option}
            onClick={(e) => {
              document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
              e.currentTarget.href = href + window.location.search;
            }}
          >
            {l.toUpperCase()}
          </a>
        );
      })}
    </nav>
  );
}
