import { CONSENT_COOKIE, CONSENT_VERSION, parseConsent, serializeConsent } from './consent';

describe('consent cookie', () => {
  it('round-trips the choices with the policy version and date', () => {
    const value = serializeConsent({ analytics: true, marketing: false }, new Date('2026-12-20'));
    expect(parseConsent(value)).toEqual({
      analytics: true,
      marketing: false,
      version: CONSENT_VERSION,
      at: '2026-12-20',
    });
  });

  it('treats a missing, malformed or outdated cookie as no answer', () => {
    expect(parseConsent(undefined)).toBeNull();
    expect(parseConsent('not json')).toBeNull();
    expect(parseConsent(encodeURIComponent('{"analytics":"yes"}'))).toBeNull();
    expect(
      parseConsent(encodeURIComponent(JSON.stringify({ v: 0, a: 1, m: 1, at: '2025-01-01' }))),
    ).toBeNull();
  });

  it('has a stable cookie name', () => {
    expect(CONSENT_COOKIE).toBe('rks_consent');
  });
});
