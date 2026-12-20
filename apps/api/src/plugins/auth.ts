import fp from 'fastify-plugin';
import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { AppConfig } from '../config/env.js';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';

export const AUTH_COOKIE = 'rks_session';
/** Shoppers get their own cookie, so a staff session and a customer session never mix. */
export const CUSTOMER_COOKIE = 'rks_customer';

export type Role = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export interface SessionClaims {
  sub: string;
  role: Role;
  /** Staff session version; a password change bumps it and ends older sessions. */
  sv?: number;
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
    /**
     * Customer id from a valid customer cookie, or undefined. Never throws and
     * does not check the session version: only for linking a guest checkout.
     * Anything that reads account data uses requireCustomer.
     */
    customerFromCookie: (req: FastifyRequest) => string | undefined;
    requireCustomer: (req: FastifyRequest) => Promise<void>;
  }
  interface FastifyRequest {
    customerId?: string;
  }
  interface FastifyReply {
    /** Resolves to void, not the reply: a reply is thenable and awaiting it would hang. */
    setAuthCookie: (claims: SessionClaims, opts?: { maxAgeSeconds?: number }) => Promise<void>;
    clearAuthCookie: () => FastifyReply;
    setCustomerCookie: (customerId: string, maxAgeSeconds: number, sessionVersion: number) => void;
    clearCustomerCookie: () => FastifyReply;
  }
}

/**
 * JWT sessions stored in an HttpOnly, SameSite=Strict cookie:
 * JavaScript in the browser cannot read the token (XSS) and other sites cannot
 * send it (CSRF). `Secure` is on everywhere except local dev and tests.
 */
export interface AuthPluginOptions {
  config: AppConfig;
  /**
   * Current customer session version (null = account gone). A password reset
   * bumps it, so cookies issued before the reset stop working everywhere.
   */
  customerSessionVersion?: (customerId: string) => Promise<number | null>;
}

export const authPlugin = fp<AuthPluginOptions>(async (app, { config, customerSessionVersion }) => {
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
        {
          sub: claims.sub,
          role: claims.role,
          ...(claims.sv !== undefined ? { sv: claims.sv } : {}),
        },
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

  app.decorate('customerFromCookie', (req: FastifyRequest) => {
    const token = req.cookies[CUSTOMER_COOKIE];
    if (!token) return undefined;
    try {
      const claims = app.jwt.verify<SessionClaims>(token);
      return claims.role === 'CUSTOMER' ? claims.sub : undefined;
    } catch {
      return undefined;
    }
  });

  app.decorate('requireCustomer', async (req: FastifyRequest) => {
    const id = app.customerFromCookie(req);
    if (!id) throw new UnauthorizedError();
    if (customerSessionVersion) {
      const claims = app.jwt.decode<SessionClaims>(req.cookies[CUSTOMER_COOKIE]!);
      const current = await customerSessionVersion(id);
      if (current === null || (claims?.sv ?? 0) !== current) throw new UnauthorizedError();
    }
    req.customerId = id;
  });

  app.decorateReply(
    'setCustomerCookie',
    function (
      this: FastifyReply,
      customerId: string,
      maxAgeSeconds: number,
      sessionVersion: number,
    ) {
      const token = app.jwt.sign(
        { sub: customerId, role: 'CUSTOMER', sv: sessionVersion },
        { expiresIn: maxAgeSeconds },
      );
      this.setCookie(CUSTOMER_COOKIE, token, {
        httpOnly: true,
        secure,
        sameSite: 'strict',
        path: '/',
        maxAge: maxAgeSeconds,
        ...(domain ? { domain } : {}),
      });
    },
  );

  app.decorateReply('clearCustomerCookie', function (this: FastifyReply) {
    return this.clearCookie(CUSTOMER_COOKIE, { path: '/', ...(domain ? { domain } : {}) });
  });
});
