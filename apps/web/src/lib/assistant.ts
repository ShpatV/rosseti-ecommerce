import type { Locale } from '@/i18n/config';
import { api } from './api';
import type { ProductSummary } from './catalog';
import { emptyFilters, toSearchParams, type Sort } from './filters';

export interface AssistantInfo {
  enabled: boolean;
  /** Google's Gemini may read a question our own answers miss. */
  ai: boolean;
  suggestions: string[];
}

interface AssistantFilters {
  category: string | null;
  q: string | null;
  sizes: string[];
  colors: string[];
  min: number | null;
  max: number | null;
  sort: Sort;
}

export type AssistantReply =
  | { kind: 'answer'; locale: Locale; text: string; linkHref: string | null }
  | {
      kind: 'products';
      /** False: nothing fits everything asked, these are the closest. */
      exact: boolean;
      items: ProductSummary[];
      total: number;
      filters: AssistantFilters;
    }
  | { kind: 'unknown'; suggestions: string[] };

/** Off, or an API hiccup: the shop simply shows no chat. */
export const getAssistantSafe = (locale: Locale) =>
  api<AssistantInfo>(`/v1/assistant?locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit).catch((): AssistantInfo => ({ enabled: false, ai: false, suggestions: [] }));

const post = (question: string, locale: Locale): RequestInit => ({
  method: 'POST',
  body: JSON.stringify({ question, locale }),
});

export const askAssistant = (question: string, locale: Locale) =>
  api<AssistantReply>('/v1/assistant/ask', post(question, locale));

/** "Not what I meant": staff see the question in the admin. */
export const reportWrongAnswer = (question: string, locale: Locale) =>
  api<void>('/v1/assistant/wrong', post(question, locale));

/** The shop page with the same filters the assistant used. */
export function shopPath(f: AssistantFilters): string {
  const params = toSearchParams({
    ...emptyFilters,
    sizes: f.sizes,
    colors: f.colors,
    sort: f.sort,
    inStock: true,
    ...(f.min ? { minPriceCents: f.min } : {}),
    ...(f.max ? { maxPriceCents: f.max } : {}),
    ...(f.q ? { q: f.q } : {}),
  });
  return `/shop${f.category ? `/${encodeURIComponent(f.category)}` : ''}?${params}`;
}
