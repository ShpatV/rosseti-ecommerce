import fp from 'fastify-plugin';
import helmet from '@fastify/helmet';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { timingSafeEqual } from 'node:crypto';
import type { AppConfig } from '../config/env.js';
/** Custom header required for multipart uploads (forces a CORS preflight cross-site). */
export const UPLOAD_HEADER = 'x-rks-upload';

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Route accepts multipart/form-data (with the upload header). */
    multipart?: boolean;
  }
}

export const INTERNAL_TOKEN_HEADER = 'x-internal-token';

/**
 * The storefront renders pages on its server, so every shopper's catalog read
 * arrives from the same IP. Those reads carry a shared secret and skip the
 * per-IP limit; writes (login, checkout) never do.
 */
export function isTrustedRead(
  token: string | undefined,
  method: string,
  header: string | string[] | undefined,
): boolean {
  if (!token || (method !== 'GET' && method !== 'HEAD') || typeof header !== 'string') {
    return false;
  }
  const a = Buffer.from(header);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const securityPlugin = fp<{ config: AppConfig }>(async (app, { config }) => {
  // API only serves JSON, so the strictest CSP is fine.
  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    hsts: { maxAge: 31_536_000, includeSubDomains: true, preload: true },
  });

  await app.register(cors, {
    origin: config.CORS_ORIGINS,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  });

  // CSRF hardening: browsers can only send cross-site requests without a
  // preflight as form or text/plain bodies. Requiring JSON for every request
  // with a body (plus SameSite=Strict cookies) closes that door.
  app.addHook('onRequest', async (req, reply) => {
    const hasBody =
      Number(req.headers['content-length'] ?? 0) > 0 ||
      req.headers['transfer-encoding'] !== undefined;
    if (!hasBody || req.method === 'GET' || req.method === 'HEAD') return;
    const type = (req.headers['content-type'] ?? '').split(';')[0]?.trim().toLowerCase();
    // File uploads: only on routes that opt in, and only with a custom header,
    // which a cross-site form cannot send without a CORS preflight.
    const uploadOk =
      type === 'multipart/form-data' &&
      req.routeOptions.config?.multipart === true &&
      req.headers[UPLOAD_HEADER] === '1';
    if (type !== 'application/json' && !uploadOk) {
      return reply
        .code(415)
        .send({ code: 'UNSUPPORTED_MEDIA_TYPE', message: 'Request body must be application/json' });
    }
  });

  // In-memory per instance (no Redis). Cloudflare WAF rate limiting is the
  // global first line of defense; this protects each API replica.
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_MAX,
    allowList: (req) =>
      isTrustedRead(config.INTERNAL_API_TOKEN, req.method, req.headers[INTERNAL_TOKEN_HEADER]),
    timeWindow: config.RATE_LIMIT_WINDOW,
    errorResponseBuilder: (_req, ctx) => ({
      statusCode: 429,
      code: 'RATE_LIMITED',
      message: `Too many requests, retry in ${ctx.after}`,
    }),
  });
});
