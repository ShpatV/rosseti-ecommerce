import type { FastifyInstance, FastifyRequest } from 'fastify';
import { ForbiddenError, UnauthorizedError } from '../../lib/errors.js';
import type { AuthService, StaffProfile } from './auth.service.js';

declare module 'fastify' {
  interface FastifyRequest {
    staff?: StaffProfile;
  }
}

/**
 * preHandler for admin routes: valid cookie JWT + staff still active in the
 * DB + role allowed. Deactivating someone takes effect on their next request.
 */
export const makeRequireStaff =
  (app: FastifyInstance, auth: AuthService) =>
  (...roles: StaffProfile['role'][]) =>
  async (req: FastifyRequest) => {
    await app.authenticate(req);
    if (req.user.role !== 'ADMIN' && req.user.role !== 'STAFF') throw new UnauthorizedError();
    const staff = await auth.currentStaff(req.user.sub, req.user.sv ?? 0);
    if (roles.length && !roles.includes(staff.role)) throw new ForbiddenError();
    req.staff = staff;
  };

export type RequireStaff = ReturnType<typeof makeRequireStaff>;
