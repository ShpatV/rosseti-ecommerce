import type { Locale } from '../config';
import { en, type Dictionary } from './en';
import { sq } from './sq';

export type { Dictionary };

// Both dictionaries are a few KB, so they are bundled rather than loaded lazily.
const dictionaries: Record<Locale, Dictionary> = { en, sq };

export const getDictionary = (locale: Locale): Dictionary => dictionaries[locale];

/** Fills `{name}` placeholders. */
export const format = (template: string, vars: Record<string, string | number>): string =>
  template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));

/** Picks the singular or plural form (English and Albanian both use one/other). */
export const plural = (count: number, one: string, other: string): string =>
  format(count === 1 ? one : other, { count });
