import { notFound } from 'next/navigation';
import { isLocale, type Locale } from './config';

export type LocaleParams = Promise<{ locale: string }>;

/** Reads and validates the `[locale]` route segment (404 for anything unknown). */
export async function localeFrom(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
