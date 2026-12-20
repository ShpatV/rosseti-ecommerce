import type { FastifyPluginAsync } from 'fastify';
import { idParams } from '../admin/admin-catalog.schemas.js';
import type { CustomersService } from './customers.service.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
} from './customers.schemas.js';

export const customerRoutes =
  (
    customers: CustomersService,
    opts: { loginRateLimitMax: number; sessionDays: number },
  ): FastifyPluginAsync =>
  async (app) => {
    const maxAge = opts.sessionDays * 86_400;
    const limited = {
      config: { rateLimit: { max: opts.loginRateLimitMax, timeWindow: '1 minute' } },
    };
    const signedIn = { preHandler: app.requireCustomer };

    app.addHook('onSend', async (_req, reply) => {
      reply.header('cache-control', 'no-store');
    });

    app.post('/auth/register', limited, async (req, reply) => {
      const profile = await customers.register(registerSchema.parse(req.body));
      reply.setCustomerCookie(
        profile.id,
        maxAge,
        (await customers.sessionVersion(profile.id)) ?? 0,
      );
      return reply.code(201).send(profile);
    });

    app.post('/auth/login', limited, async (req, reply) => {
      const { email, password } = loginSchema.parse(req.body);
      const profile = await customers.login(email, password);
      reply.setCustomerCookie(
        profile.id,
        maxAge,
        (await customers.sessionVersion(profile.id)) ?? 0,
      );
      return profile;
    });

    // Same answer whether or not the email has an account.
    app.post('/auth/password/forgot', limited, async (req, reply) => {
      await customers.forgotPassword(forgotPasswordSchema.parse(req.body).email);
      return reply.code(202).send({ ok: true });
    });

    app.post('/auth/password/reset', limited, async (req, reply) => {
      const { token, password } = resetPasswordSchema.parse(req.body);
      const profile = await customers.resetPassword(token, password);
      reply.setCustomerCookie(
        profile.id,
        maxAge,
        (await customers.sessionVersion(profile.id)) ?? 0,
      );
      return profile;
    });

    app.post('/auth/logout', async (_req, reply) => {
      reply.clearCustomerCookie();
      return reply.code(204).send();
    });

    // Lets the shop ask "who is signed in?" without a 401 for every guest.
    app.get('/auth/session', async (req) => {
      const id = app.customerFromCookie(req);
      const customer = id ? await customers.profile(id).catch(() => null) : null;
      return { customer };
    });

    app.get('/account/me', signedIn, async (req) => customers.profile(req.customerId!));

    app.patch('/account/me', signedIn, async (req) =>
      customers.updateProfile(req.customerId!, updateProfileSchema.parse(req.body)),
    );

    app.get('/account/orders', signedIn, async (req) => customers.orders(req.customerId!));

    app.get('/account/orders/:id', signedIn, async (req) =>
      customers.order(req.customerId!, idParams.parse(req.params).id),
    );
  };
