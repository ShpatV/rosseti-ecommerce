import { createHmac, timingSafeEqual } from 'node:crypto';
import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { CustomersService } from './customers.service.js';
import { GOOGLE_AUTHORIZE_URL, pkceChallenge, randomToken, type GoogleIdentity } from './google.js';

const OAUTH_COOKIE = 'rks_oauth';
const FLOW_SECONDS = 600;

const startQuery = z.strictObject({
  next: z.string().max(500).optional(),
  locale: z.enum(['en', 'sq']).optional(),
});
const callbackQuery = z.object({
  code: z.string().max(2000).optional(),
  state: z.string().max(200).optional(),
  error: z.string().max(200).optional(),
});
const flowSchema = z.strictObject({
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  next: z.string(),
  locale: z.enum(['en', 'sq']),
});

/** Only paths on this shop: no "//host", no "/\\host", no absolute URLs. */
export function safeNext(next: string | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) {
    return '/account';
  }
  return next;
}

/** Signed, expiring cookie value: base64url(json).hmac. Its own key, so it can never pass as a session. */
export function sealFlow(key: string, flow: object, ttlSeconds: number, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ ...flow, exp: now + ttlSeconds * 1000 })).toString(
    'base64url',
  );
  return `${body}.${createHmac('sha256', key).update(body).digest('base64url')}`;
}

export function openFlow(key: string, value: string, now = Date.now()): unknown {
  const [body, mac] = value.split('.');
  if (!body || !mac) return undefined;
  const expected = createHmac('sha256', key).update(body).digest();
  const given = Buffer.from(mac, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return undefined;
  const data = JSON.parse(Buffer.from(body, 'base64url').toString()) as { exp?: number };
  if (typeof data.exp !== 'number' || data.exp < now) return undefined;
  delete data.exp;
  return data;
}

const htmlEscape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export interface GoogleRouteOptions {
  google: GoogleIdentity;
  clientId: string;
  apiPublicUrl: string;
  shopUrl: string;
  secureCookies: boolean;
  cookieDomain?: string;
  sessionDays: number;
  rateLimitMax: number;
  /** Secret for the flow cookie's HMAC (a key derived from JWT_SECRET). */
  flowKey: string;
}

/**
 * "Sign in with Google" (OpenID Connect, authorization code + PKCE).
 * /start keeps state, nonce and the PKCE verifier in a signed, HttpOnly,
 * ten-minute cookie (SameSite=Lax, so it comes back on Google's redirect).
 * /callback checks the state, lets Google verify the code, and sets the usual
 * shopper session. It answers with a tiny page that moves on to the shop, so the
 * last hop is a same-site navigation and the SameSite=Strict session cookie is sent.
 */
export const googleRoutes =
  (customers: CustomersService, opts: GoogleRouteOptions): FastifyPluginAsync =>
  async (app) => {
    const apiBase = opts.apiPublicUrl.replace(/\/$/, '');
    const redirectUri = `${apiBase}/v1/auth/google/callback`;
    // Behind a proxy prefix (https://shop/api -> api:4000) the browser sees /api/v1/...,
    // so the state cookie's Path must carry the public prefix to come back on the callback.
    const cookiePath = `${new URL(apiBase).pathname.replace(/\/$/, '')}/v1/auth/google`;
    const shop = opts.shopUrl.replace(/\/$/, '');
    const shopPath = (locale: string, path: string) => {
      const localized = path === '/sq' || path.startsWith('/sq/');
      if (locale !== 'sq' || localized) return `${shop}${path}`;
      return `${shop}${path === '/' ? '/sq' : `/sq${path}`}`;
    };
    const limited = { config: { rateLimit: { max: opts.rateLimitMax, timeWindow: '1 minute' } } };

    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    const moveOn = (reply: FastifyReply, url: string) => {
      const safe = htmlEscape(url);
      return reply
        .type('text/html; charset=utf-8')
        .header('referrer-policy', 'no-referrer')
        .send(
          `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${safe}">` +
            `<title>Rosseti</title><a href="${safe}">Continue</a>`,
        );
    };

    app.get('/auth/google/start', limited, async (req, reply) => {
      const q = startQuery.parse(req.query);
      const flow = {
        state: randomToken(),
        nonce: randomToken(),
        verifier: randomToken(),
        next: safeNext(q.next),
        locale: q.locale ?? 'en',
      };
      reply.setCookie(OAUTH_COOKIE, sealFlow(opts.flowKey, flow, FLOW_SECONDS), {
        httpOnly: true,
        secure: opts.secureCookies,
        sameSite: 'lax',
        path: cookiePath,
        maxAge: FLOW_SECONDS,
        ...(opts.cookieDomain ? { domain: opts.cookieDomain } : {}),
      });
      const url = new URL(GOOGLE_AUTHORIZE_URL);
      url.search = new URLSearchParams({
        client_id: opts.clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'openid email profile',
        state: flow.state,
        nonce: flow.nonce,
        code_challenge: pkceChallenge(flow.verifier),
        code_challenge_method: 'S256',
        prompt: 'select_account',
        hl: flow.locale,
      }).toString();
      return reply.redirect(url.toString(), 302);
    });

    app.get('/auth/google/callback', limited, async (req, reply) => {
      const q = callbackQuery.parse(req.query);
      const raw = req.cookies[OAUTH_COOKIE];
      reply.clearCookie(OAUTH_COOKIE, {
        path: cookiePath,
        ...(opts.cookieDomain ? { domain: opts.cookieDomain } : {}),
      });
      let flow: z.infer<typeof flowSchema> | undefined;
      try {
        flow = raw ? flowSchema.parse(openFlow(opts.flowKey, raw)) : undefined;
      } catch {
        flow = undefined;
      }
      const failed = () =>
        moveOn(reply, `${shopPath(flow?.locale ?? 'en', '/login')}?error=google`);
      if (!flow || !q.state || q.state !== flow.state || q.error || !q.code) return failed();
      try {
        const profile = await opts.google.exchange(q.code, flow.verifier, flow.nonce);
        const customer = await customers.signInWithGoogle(profile, flow.locale);
        reply.setCustomerCookie(
          customer.id,
          opts.sessionDays * 86_400,
          (await customers.sessionVersion(customer.id)) ?? 0,
        );
        return moveOn(reply, shopPath(flow.locale, flow.next));
      } catch (err) {
        req.log.warn({ err: (err as Error).message }, 'google sign-in failed');
        return failed();
      }
    });
  };
