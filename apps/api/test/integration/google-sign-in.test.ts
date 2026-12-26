import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createAdminPrisma, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp, RecordingPublisher, testConfig } from '../helpers/app.js';
import type { GoogleIdentity, GoogleProfile } from '../../src/modules/customers/google.js';
import { JOBS } from '../../src/jobs/queue.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

/** Stands in for Google: each code maps to the profile Google would return. */
class FakeGoogle implements GoogleIdentity {
  profiles = new Map<string, GoogleProfile>();
  calls: { code: string; verifier: string; nonce: string }[] = [];
  async exchange(code: string, verifier: string, nonce: string) {
    this.calls.push({ code, verifier, nonce });
    const p = this.profiles.get(code);
    if (!p) throw new Error('bad code');
    return p;
  }
}

const config = testConfig({
  GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'secret-xyz',
  API_PUBLIC_URL: 'http://api.test',
  SHOP_URL: 'http://shop.test',
});

/** Starts sign-in and returns the agent (holding the state cookie) and Google's state. */
async function start(app: FastifyInstance, query = '') {
  const agent = request.agent(app.server);
  const res = await agent.get(`/v1/auth/google/start${query}`);
  const url = new URL(String(res.headers.location));
  return { agent, res, url, state: url.searchParams.get('state')! };
}

const redirectTarget = (html: string) => /url=([^"]+)"/.exec(html)?.[1]?.replace(/&amp;/g, '&');

describe('sign in with Google', () => {
  let app: FastifyInstance;
  let google: FakeGoogle;
  let jobs: RecordingPublisher;

  beforeAll(async () => {
    google = new FakeGoogle();
    jobs = new RecordingPublisher();
    app = await buildTestApp(prisma, { config, jobs, google });
  });
  beforeEach(async () => {
    await resetDatabase(admin);
    google.profiles.clear();
    google.calls = [];
    jobs.jobs = [];
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  it('tells the shop whether Google sign-in is set up', async () => {
    expect((await request(app.server).get('/v1/auth/providers')).body).toEqual({ google: true });
    const off = await buildTestApp(prisma);
    expect((await request(off.server).get('/v1/auth/providers')).body).toEqual({ google: false });
    expect((await request(off.server).get('/v1/auth/google/start')).status).toBe(404);
    await off.close();
  });

  it('sends the shopper to Google with state, nonce and PKCE in a short-lived cookie', async () => {
    const { res, url } = await start(app, '?next=/account/orders&locale=sq');
    expect(res.status).toBe(302);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'client-123.apps.googleusercontent.com',
      redirect_uri: 'http://api.test/v1/auth/google/callback',
      response_type: 'code',
      scope: 'openid email profile',
      code_challenge_method: 'S256',
      hl: 'sq',
    });
    expect(url.searchParams.get('state')).toMatch(/^[\w-]{32,}$/);
    expect(url.searchParams.get('nonce')).toMatch(/^[\w-]{32,}$/);
    expect(url.searchParams.get('code_challenge')).toMatch(/^[\w-]{43}$/);
    const cookie = String(res.headers['set-cookie']);
    expect(cookie).toMatch(/rks_oauth=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).toMatch(/Max-Age=600/);
  });

  it('scopes the state cookie to the public API path when the API sits under a prefix', async () => {
    // Production serves the API at https://<shop>/api and the proxy strips /api, so the
    // browser only returns the cookie if its Path includes the prefix.
    const prefixed = await buildTestApp(prisma, {
      config: { ...config, API_PUBLIC_URL: 'https://shop.test/api/' },
      jobs,
      google,
    });
    const res = await request(prefixed.server).get('/v1/auth/google/start');
    expect(new URL(String(res.headers.location)).searchParams.get('redirect_uri')).toBe(
      'https://shop.test/api/v1/auth/google/callback',
    );
    expect(String(res.headers['set-cookie'])).toMatch(/Path=\/api\/v1\/auth\/google(;|$)/);
    const plain = await start(app);
    expect(String(plain.res.headers['set-cookie'])).toMatch(/Path=\/v1\/auth\/google(;|$)/);
    await prefixed.close();
  });

  it('creates an account for a new shopper and signs them in', async () => {
    const { agent, state } = await start(app, '?next=/account/orders&locale=sq');
    google.profiles.set('code-1', {
      sub: 'g-1',
      email: 'Arta@Gmail.com',
      emailVerified: true,
      name: 'Arta Krasniqi',
    });

    const cb = await agent.get(`/v1/auth/google/callback?code=code-1&state=${state}`);

    expect(cb.status).toBe(200);
    expect(redirectTarget(cb.text)).toBe('http://shop.test/sq/account/orders');
    expect(String(cb.headers['set-cookie'])).toMatch(/rks_customer=/);
    expect(google.calls[0]!.verifier).toMatch(/^[\w-]{43,}$/);
    const me = await agent.get('/v1/account/me');
    expect(me.body).toMatchObject({ email: 'arta@gmail.com', name: 'Arta Krasniqi' });
    const row = await admin.customer.findUniqueOrThrow({ where: { email: 'arta@gmail.com' } });
    expect(row).toMatchObject({ googleSub: 'g-1', passwordHash: null, locale: 'sq' });
    expect(jobs.jobs.map((j) => j.name)).toEqual([JOBS.customerWelcome]);
  });

  it('links Google to an existing account with the same verified email', async () => {
    const reg = await request(app.server)
      .post('/v1/auth/register')
      .send({ email: 'arta@gmail.com', password: 'a long enough password', name: 'Arta' });
    const { agent, state } = await start(app);
    google.profiles.set('c', {
      sub: 'g-2',
      email: 'arta@gmail.com',
      emailVerified: true,
      name: 'Other',
    });

    await agent.get(`/v1/auth/google/callback?code=c&state=${state}`);

    const me = await agent.get('/v1/account/me');
    expect(me.body.id).toBe(reg.body.id);
    expect(me.body.name).toBe('Arta');
    const row = await admin.customer.findUniqueOrThrow({ where: { id: reg.body.id } });
    expect(row.googleSub).toBe('g-2');
    expect(row.passwordHash).not.toBeNull();

    // Next time the Google id alone finds the account, even if the Gmail address changed.
    const again = await start(app);
    google.profiles.set('d', {
      sub: 'g-2',
      email: 'new@gmail.com',
      emailVerified: true,
      name: 'A',
    });
    await again.agent.get(`/v1/auth/google/callback?code=d&state=${again.state}`);
    expect((await again.agent.get('/v1/account/me')).body.id).toBe(reg.body.id);
  });

  it('refuses a callback without the matching state cookie (forged or replayed)', async () => {
    const { agent, state } = await start(app);
    google.profiles.set('c', { sub: 'g', email: 'a@b.co', emailVerified: true, name: 'A' });

    const forged = await request(app.server).get(`/v1/auth/google/callback?code=c&state=${state}`);
    expect(redirectTarget(forged.text)).toBe('http://shop.test/login?error=google');
    expect(String(forged.headers['set-cookie'])).not.toMatch(/rks_customer=/);

    const wrong = await agent.get('/v1/auth/google/callback?code=c&state=not-the-state');
    expect(redirectTarget(wrong.text)).toBe('http://shop.test/login?error=google');
    expect(google.calls).toHaveLength(0);
    expect(await admin.customer.count()).toBe(0);
  });

  it('refuses an unverified Google email and a cancelled consent screen', async () => {
    const { agent, state } = await start(app, '?locale=sq');
    google.profiles.set('c', { sub: 'g', email: 'a@b.co', emailVerified: false, name: 'A' });
    const res = await agent.get(`/v1/auth/google/callback?code=c&state=${state}`);
    expect(redirectTarget(res.text)).toBe('http://shop.test/sq/login?error=google');
    expect(await admin.customer.count()).toBe(0);

    const cancelled = await start(app);
    const res2 = await cancelled.agent.get(
      `/v1/auth/google/callback?error=access_denied&state=${cancelled.state}`,
    );
    expect(redirectTarget(res2.text)).toBe('http://shop.test/login?error=google');
  });

  it('only returns to pages on this shop', async () => {
    for (const next of ['//evil.com', 'https://evil.com', '/\\evil.com']) {
      const { agent, state } = await start(app, `?next=${encodeURIComponent(next)}`);
      google.profiles.set('c', { sub: 'g', email: 'a@b.co', emailVerified: true, name: 'A' });
      const res = await agent.get(`/v1/auth/google/callback?code=c&state=${state}`);
      expect(redirectTarget(res.text)).toBe('http://shop.test/account');
    }
  });
});
