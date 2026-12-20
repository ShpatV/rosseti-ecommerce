import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { BadRequestError, NotFoundError, WrongPasswordError } from '../../lib/errors.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import { hashPassword, verifyPassword } from '../auth/password.js';
import type { CreateStaffInput, UpdateStaffInput } from './staff.schemas.js';

const memberSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  active: true,
  lastLoginAt: true,
  lockedUntil: true,
  createdAt: true,
} as const;

type Row = {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
  active: boolean;
  lastLoginAt: Date | null;
  lockedUntil: Date | null;
  createdAt: Date;
};
const present = ({ lockedUntil, ...m }: Row) => ({
  ...m,
  locked: !!lockedUntil && lockedUntil > new Date(),
});

/**
 * The back-office team, managed by admins. Role and active are read from the
 * database on every request, so changes apply on the person's next click;
 * password changes bump sessionVersion, which signs out older sessions.
 */
export class StaffService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly audit: AuditRepository,
  ) {}

  async list() {
    const rows = await this.prisma.staffUser.findMany({
      orderBy: [{ active: 'desc' }, { role: 'asc' }, { email: 'asc' }],
      select: memberSelect,
    });
    return rows.map(present);
  }

  async create(actor: StaffActor, input: CreateStaffInput) {
    const passwordHash = await hashPassword(input.password);
    return this.prisma.$transaction(async (tx) => {
      const m = await tx.staffUser.create({
        data: { email: input.email, name: input.name, role: input.role, passwordHash },
        select: memberSelect,
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'staff.create',
        entity: 'StaffUser',
        entityId: m.id,
        data: { email: m.email, role: m.role },
      });
      return present(m);
    });
  }

  update(actor: StaffActor, id: string, input: UpdateStaffInput) {
    return this.prisma.$transaction(async (tx) => {
      if (id === actor.id && (input.active === false || input.role === 'STAFF')) {
        throw new BadRequestError('You cannot switch off or demote your own account.');
      }
      // Serialise admin changes so two of them cannot remove the last admin at once.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('staff-admins'))`;
      const before = await tx.staffUser.findUnique({ where: { id }, select: memberSelect });
      if (!before) throw new NotFoundError('Team member not found');
      const m = await tx.staffUser.update({ where: { id }, data: input, select: memberSelect });
      await this.assertAnAdminRemains(tx);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'staff.update',
        entity: 'StaffUser',
        entityId: id,
        data: {
          before: Object.fromEntries(Object.keys(input).map((k) => [k, before[k as keyof Row]])),
          after: input,
        },
      });
      return present(m);
    });
  }

  /** Admin sets a new password: unlocks the account and signs out its sessions. */
  async setPassword(actor: StaffActor, id: string, password: string) {
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.staffUser.updateMany({
        where: { id },
        data: {
          passwordHash,
          failedLogins: 0,
          lockedUntil: null,
          sessionVersion: { increment: 1 },
        },
      });
      if (!count) throw new NotFoundError('Team member not found');
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'staff.password-reset',
        entity: 'StaffUser',
        entityId: id,
        data: {},
      });
    });
  }

  /** Own password change. Returns the new session version for the caller's fresh cookie. */
  async changeOwnPassword(actor: StaffActor, current: string, next: string) {
    if (current === next) throw new BadRequestError('Choose a password you have not used here.');
    const user = await this.prisma.staffUser.findUnique({
      where: { id: actor.id },
      select: { passwordHash: true },
    });
    if (!user || !(await verifyPassword(user.passwordHash, current))) {
      throw new WrongPasswordError();
    }
    const passwordHash = await hashPassword(next);
    return this.prisma.$transaction(async (tx) => {
      const { sessionVersion } = await tx.staffUser.update({
        where: { id: actor.id },
        data: { passwordHash, sessionVersion: { increment: 1 } },
        select: { sessionVersion: true },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'staff.password-change',
        entity: 'StaffUser',
        entityId: actor.id,
        data: {},
      });
      return sessionVersion;
    });
  }

  private async assertAnAdminRemains(tx: TransactionClient) {
    const admins = await tx.staffUser.count({ where: { role: 'ADMIN', active: true } });
    if (!admins) throw new BadRequestError('Keep at least one active admin.');
  }
}
