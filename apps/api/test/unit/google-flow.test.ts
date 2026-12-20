import { describe, expect, it } from 'vitest';
import { openFlow, safeNext, sealFlow } from '../../src/modules/customers/google.routes.js';
import { pkceChallenge } from '../../src/modules/customers/google.js';

describe('Google sign-in flow cookie', () => {
  const key = 'k'.repeat(64);
  const flow = { state: 's', nonce: 'n', verifier: 'v', next: '/account', locale: 'en' };

  it('opens what it sealed, within ten minutes', () => {
    const sealed = sealFlow(key, flow, 600, 1_000);
    expect(openFlow(key, sealed, 1_000 + 599_000)).toEqual(flow);
  });

  it('refuses an expired, tampered or foreign-key cookie', () => {
    const sealed = sealFlow(key, flow, 600, 1_000);
    expect(openFlow(key, sealed, 1_000 + 601_000)).toBeUndefined();
    const [body, mac] = sealed.split('.');
    const forged = Buffer.from(JSON.stringify({ ...flow, next: '//evil', exp: 9e15 })).toString(
      'base64url',
    );
    expect(openFlow(key, `${forged}.${mac}`)).toBeUndefined();
    expect(openFlow('other'.repeat(13), sealed, 1_000)).toBeUndefined();
    expect(openFlow(key, `${body}`)).toBeUndefined();
  });
});

describe('return path and PKCE', () => {
  it('keeps shop paths and drops anything that leaves the shop', () => {
    expect(safeNext('/account/orders?x=1')).toBe('/account/orders?x=1');
    for (const bad of [undefined, '', 'account', '//evil.com', 'https://evil.com', '/\\evil.com']) {
      expect(safeNext(bad)).toBe('/account');
    }
  });

  it('derives the S256 challenge (base64url SHA-256, unpadded) from the verifier', () => {
    const verifier = 'dBjftJeZ4CVP-mJ92ZyBA9c13Fb2s46KOT3NT_VH8w4';
    const challenge = pkceChallenge(verifier);
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(challenge, 'base64url')).toHaveLength(32);
    expect(pkceChallenge(verifier)).toBe(challenge);
    expect(pkceChallenge(`${verifier}x`)).not.toBe(challenge);
  });
});
