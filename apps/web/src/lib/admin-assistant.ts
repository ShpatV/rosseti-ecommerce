import type { Locale } from '@/i18n/config';
import { api, json } from './admin-api';
import type { AssistantReply } from './assistant';

export interface AnswerDraft {
  questionEn: string;
  questionSq: string;
  /** Other ways shoppers ask the same. */
  wordingsEn: string[];
  wordingsSq: string[];
  answerEn: string;
  answerSq: string;
  linkHref: string | null;
  /** Shown as a button when the chat opens. */
  suggested: boolean;
  published: boolean;
}
export interface AdminAnswer extends AnswerDraft {
  id: string;
  version: number;
}
export interface MissedQuestion {
  id: string;
  question: string;
  locale: Locale;
  count: number;
  lastAt: string;
}

export interface AssistantSettings {
  enabled: boolean;
  /** Gemini reads the questions our own answers miss. */
  aiEnabled: boolean;
  aiPerVisitorDay: number;
  aiPerMonth: number;
}
export interface AiStatus {
  hasKey: boolean;
  usedThisMonth: number;
}
export interface TryResult {
  reply: AssistantReply;
  ai: 'not-needed' | 'off' | 'limit' | 'failed' | 'no-idea' | 'understood' | 'remembered';
}

/** What became of the questions in a CSV. */
export interface ImportResult {
  added: number;
  known: number;
  unanswered: number;
  invalid: number;
  full: number;
  /** Names in the file that no saved answer has. */
  missingAnswers: string[];
}

/** What an answer can fill in by itself, from the shop's settings. Same list as the API's. */
export const LIVE_VALUES = [
  'deliveryFee',
  'freeDeliveryFrom',
  'paymentMethods',
  'phone',
  'address',
  'hours',
] as const;

export const emptyAnswer: AnswerDraft = {
  questionEn: '',
  questionSq: '',
  wordingsEn: [],
  wordingsSq: [],
  answerEn: '',
  answerSq: '',
  linkHref: null,
  suggested: false,
  published: true,
};

/** Only the fields the API accepts, in the order it lists them. */
const body = (a: AnswerDraft): AnswerDraft => ({
  questionEn: a.questionEn,
  questionSq: a.questionSq,
  wordingsEn: a.wordingsEn,
  wordingsSq: a.wordingsSq,
  answerEn: a.answerEn,
  answerSq: a.answerSq,
  linkHref: a.linkHref?.trim() || null,
  suggested: a.suggested,
  published: a.published,
});

const BASE = '/v1/admin/assistant';
const fresh = { cache: 'no-store' } as const;

export const assistantApi = {
  settings: () => api<AssistantSettings>(`${BASE}/settings`, fresh),
  saveSettings: (settings: AssistantSettings) =>
    api<AssistantSettings>(`${BASE}/settings`, json('PUT', settings)),
  aiStatus: () => api<AiStatus>(`${BASE}/ai`, fresh),
  answers: () => api<AdminAnswer[]>(`${BASE}/answers`, fresh),
  loadStarters: () => api<{ count: number }>(`${BASE}/starters`, json('POST', {})),
  create: (draft: AnswerDraft, missId?: string) =>
    api<AdminAnswer>(
      `${BASE}/answers`,
      json('POST', { ...body(draft), ...(missId ? { missId } : {}) }),
    ),
  update: (id: string, version: number, draft: AnswerDraft) =>
    api<AdminAnswer>(`${BASE}/answers/${id}`, json('PUT', { ...body(draft), version })),
  remove: (id: string) => api<void>(`${BASE}/answers/${id}`, { method: 'DELETE' }),
  misses: () => api<MissedQuestion[]>(`${BASE}/misses`, fresh),
  teach: (missId: string, answerId: string, locale: Locale) =>
    api<void>(`${BASE}/misses/${missId}/teach`, json('POST', { answerId, locale })),
  dismiss: (missId: string) => api<void>(`${BASE}/misses/${missId}`, { method: 'DELETE' }),
  importCsv: (csv: string) => api<ImportResult>(`${BASE}/questions/import`, json('POST', { csv })),
  tryIt: (question: string, locale: Locale) =>
    api<TryResult>(`${BASE}/try`, json('POST', { question, locale })),
};
