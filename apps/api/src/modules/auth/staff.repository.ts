import type { PrismaClient } from '../../db/client.js';

export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export class StaffRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findByEmail(email: string) {
    return this.prisma.staffUser.findUnique({ where: { email } });
  }

  findActiveById(id: string) {
    return this.prisma.staffUser.findFirst({
      where: { id, active: true },
      select: { id: true, email: true, name: true, role: true, sessionVersion: true },
    });
  }

  /** Atomic increment; locks the account when the threshold is reached. */
  async recordFailure(id: string): Promise<void> {
    const { failedLogins } = await this.prisma.staffUser.update({
      where: { id },
      data: { failedLogins: { increment: 1 } },
      select: { failedLogins: true },
    });
    if (failedLogins >= MAX_FAILED_LOGINS) {
      await this.prisma.staffUser.update({
        where: { id },
        data: { lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000), failedLogins: 0 },
      });
    }
  }

  recordSuccess(id: string) {
    return this.prisma.staffUser.update({
      where: { id },
      data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
  }
}
