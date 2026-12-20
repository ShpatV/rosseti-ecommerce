import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import type { AuthService } from './auth.service.js';
import type { RequireStaff } from './guards.js';
import type { StaffService } from '../staff/staff.service.js';
import { changeOwnPasswordSchema } from '../staff/staff.schemas.js';

const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email()).pipe(z.string().max(254)),
  password: z.string().min(1).max(200),
});

export const staffAuthRoutes =
  (
    auth: AuthService,
    requireStaff: RequireStaff,
    opts: { loginRateLimitMax: number; sessionHours: number; staff?: StaffService },
  ): FastifyPluginAsync =>
  async (app) => {
    app.post(
      '/login',
      { config: { rateLimit: { max: opts.loginRateLimitMax, timeWindow: '1 minute' } } },
      async (req, reply) => {
        const { email, password } = loginSchema.parse(req.body);
        const staff = await auth.login(email, password);
        const { sessionVersion, ...profile } = staff;
        await reply.setAuthCookie(
          { sub: staff.id, role: staff.role, sv: sessionVersion },
          { maxAgeSeconds: opts.sessionHours * 3600 },
        );
        return profile;
      },
    );

    app.post('/logout', async (_req, reply) => {
      reply.clearAuthCookie();
      return reply.code(204).send();
    });

    app.get('/me', { preHandler: requireStaff() }, async (req) => req.staff);

    // Own password: this session continues with a fresh cookie, other sessions end.
    if (opts.staff) {
      const staffService = opts.staff;
      app.post(
        '/password',
        {
          preHandler: requireStaff(),
          config: { rateLimit: { max: opts.loginRateLimitMax, timeWindow: '1 minute' } },
        },
        async (req, reply) => {
          const { currentPassword, newPassword } = changeOwnPasswordSchema.parse(req.body);
          const sv = await staffService.changeOwnPassword(req.staff!, currentPassword, newPassword);
          await reply.setAuthCookie(
            { sub: req.staff!.id, role: req.staff!.role, sv },
            { maxAgeSeconds: opts.sessionHours * 3600 },
          );
          return reply.code(204).send();
        },
      );
    }
  };
