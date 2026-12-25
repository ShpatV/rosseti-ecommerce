/**
 * Cookie consent (GDPR / ePrivacy). Strictly necessary storage (bag, sign-in,
 * language) needs no consent; analytics and marketing (which includes the
 * viewing history behind "Picked for you") stay off until the shopper opts in. The choice lives in a first-party cookie so the server can
 * read it too, and expires after 180 days so we ask again.
 */
export const CONSENT_COOKIE = 'rks_consent';
/** Bump when the categories change, so everyone is asked again. */
export const CONSENT_VERSION = 2;
export const CONSENT_MAX_AGE = 60 * 60 * 24 * 180;
/** Fired on window when the choice changes, and to reopen the banner. */
export const CONSENT_EVENT = 'rks:consent';
export const CONSENT_OPEN_EVENT = 'rks:consent-open';

export type ConsentCategory = 'analytics' | 'marketing';
export type ConsentChoices = Record<ConsentCategory, boolean>;
export interface Consent extends ConsentChoices {
  version: number;
  at: string;
}

export function serializeConsent(choices: ConsentChoices, now = new Date()): string {
  return encodeURIComponent(
    JSON.stringify({
      v: CONSENT_VERSION,
      a: choices.analytics ? 1 : 0,
      m: choices.marketing ? 1 : 0,
      at: now.toISOString().slice(0, 10),
    }),
  );
}

export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(decodeURIComponent(raw));
    if (typeof data !== 'object' || data === null) return null;
    const { v, a, m, at } = data as Record<string, unknown>;
    if (v !== CONSENT_VERSION || typeof at !== 'string') return null;
    if (![0, 1].includes(a as number) || ![0, 1].includes(m as number)) return null;
    return { analytics: a === 1, marketing: m === 1, version: CONSENT_VERSION, at };
  } catch {
    return null;
  }
}

/** Browser only: the current choice, or null when the shopper hasn't answered. */
export function readConsent(): Consent | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
  return parseConsent(match?.slice(CONSENT_COOKIE.length + 1));
}

export function writeConsent(choices: ConsentChoices): Consent {
  const secure = location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${CONSENT_COOKIE}=${serializeConsent(choices)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax${secure}`;
  const consent = readConsent() ?? { ...choices, version: CONSENT_VERSION, at: '' };
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: consent }));
  return consent;
}

/** True only when the shopper opted in to this category. */
export function hasConsent(category: ConsentCategory): boolean {
  return readConsent()?.[category] === true;
}

export function openConsentSettings() {
  window.dispatchEvent(new Event(CONSENT_OPEN_EVENT));
}
