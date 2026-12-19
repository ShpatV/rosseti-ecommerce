import fp from 'fastify-plugin';
import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

export const AUTH_COOKIE = 'rks_session';

export type Role = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface SessionClaims {
  sub: string;
  role: Role;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: SessionClaims;
    user: SessionClaims;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest) => Promise<void>;
    requireRole: (...roles: Role[]) => (req: FastifyRequest) => Promise<void>;
  }
  interface FastifyReply {
    /** Resolves to void, not the reply: a reply is thenable and awaiting it would hang. */
    setAuthCookie: (claims: SessionClaims, opts?: { maxAgeSeconds?: number }) => Promise<void>;
    clearAuthCookie: () => FastifyReply;
  }
}

/**
 * JWT sessions stored in an HttpOnly, SameSite=Strict cookie:
 * JavaScript in the browser cannot read the token (XSS) and other sites cannot
 * send it (CSRF). `Secure` is on everywhere except local dev and tests.
 */
export const authPlugin = fp<{ config: AppConfig }>(async (app, { config }) => {
  const secure = config.NODE_ENV === 'production' || config.NODE_ENV === 'staging';

  await app.register(fastifyCookie);
  await app.register(fastifyJwt, {
    secret: config.JWT_SECRET,
    cookie: { cookieName: AUTH_COOKIE, signed: false },
    sign: { expiresIn: config.JWT_EXPIRES_IN },
  });

  app.decorate('authenticate', async (req: FastifyRequest) => {
    try {
      await req.jwtVerify({ onlyCookie: true });
    } catch {
      throw new UnauthorizedError();
    }
  });

  app.decorate('requireRole', (...roles: Role[]) => async (req: FastifyRequest) => {
    await app.authenticate(req);
    if (!roles.includes(req.user.role)) throw new ForbiddenError();
  });

  const domain = config.COOKIE_DOMAIN;

  app.decorateReply(
    'setAuthCookie',
    async function (
      this: FastifyReply,
      claims: SessionClaims,
      opts: { maxAgeSeconds?: number } = {},
    ) {
      const token = await this.jwtSign(
        { sub: claims.sub, role: claims.role },
        opts.maxAgeSeconds ? { expiresIn: opts.maxAgeSeconds } : {},
      );
      this.setCookie(AUTH_COOKIE, token, {
        httpOnly: true,
        secure,
        sameSite: 'strict',
        path: '/',
        ...(domain ? { domain } : {}),
        ...(opts.maxAgeSeconds ? { maxAge: opts.maxAgeSeconds } : {}),
      });
    },
  );

  app.decorateReply('clearAuthCookie', function (this: FastifyReply) {
    return this.clearCookie(AUTH_COOKIE, { path: '/', ...(domain ? { domain } : {}) });
  });
});
