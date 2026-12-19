import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AuthService } from './auth.service.js';
import type { RequireStaff } from './guards.js';

const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  password: z.string().min(1).max(200),
});

export const staffAuthRoutes =
  (
    auth: AuthService,
    requireStaff: RequireStaff,
    opts: { loginRateLimitMax: number; sessionHours: number },
  ): FastifyPluginAsync =>
  async (app) => {
    app.post(
      '/login',
      { config: { rateLimit: { max: opts.loginRateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const { email, password } = loginSchema.parse(req.body);
        const staff = await auth.login(email, password);
        await reply.setAuthCookie(
          { sub: staff.id, role: staff.role },
          { maxAgeSeconds: opts.sessionHours * 3600 },
        );
        return staff;
      },
    );

    app.post('/logout', async (_req, reply) => {
      reply.clearAuthCookie();
      return reply.code(204).send();
    });

    app.get('/me', { preHandler: requireStaff() }, async (req) => req.staff);
  };
