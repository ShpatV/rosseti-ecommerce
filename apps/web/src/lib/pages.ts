import { api } from './api';
import type { Locale } from '@/i18n/config';

export interface InfoPageLink {
  slug: string;
  title: string;
}

export interface InfoPage extends InfoPageLink {
  body: string;
  updatedAt: string | null;
}

/** Footer and sitemap links; an API hiccup leaves them out rather than breaking the page. */
export const listInfoPages = (locale: Locale) =>
  api<InfoPageLink[]>(`/v1/pages?locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit).catch(() => [] as InfoPageLink[]);

export const getInfoPage = (slug: string, locale: Locale) =>
  api<InfoPage>(`/v1/pages/${encodeURIComponent(slug)}?locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit);
