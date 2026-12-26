import { api } from './api';
import type { Locale } from '@/i18n/config';

export const SECTION_KEYS = [
  'HERO',
  'CATEGORY_RIBBON',
  'SERVICES',
  'NEW_IN',
  'CATEGORY_TILES',
  'FEATURED',
  'PROMO',
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];
export interface HomeSectionView {
  key: SectionKey;
  /** Heading set in the admin, or null for the default. */
  title: string | null;
}

export const DEFAULT_HOME: HomeSectionView[] = SECTION_KEYS.map((key) => ({ key, title: null }));

export function normalizeHome(data: { sections: { key: string; title: string | null }[] } | null) {
  if (!data) return DEFAULT_HOME;
  return data.sections.filter((s): s is HomeSectionView =>
    (SECTION_KEYS as readonly string[]).includes(s.key),
  );
}

/** Homepage layout from Admin > Homepage; the default layout if the API is down. */
export const getHomeLayout = (locale: Locale) =>
  api<{ sections: { key: string; title: string | null }[] }>(`/v1/home?locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit)
    .catch(() => null)
    .then(normalizeHome);
