import { AccountLockedError, UnauthorizedError } from '../../lib/errors.js';
import { dummyHash, verifyPassword } from './password.js';
import type { StaffRepository } from './staff.repository.js';

export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

export interface StaffSession extends StaffProfile {
  sessionVersion: number;
}

const INVALID = 'Invalid email or password';

export class AuthService {
  constructor(private readonly staff: StaffRepository) {}

  async login(email: string, password: string): Promise<StaffSession> {
    const user = await this.staff.findByEmail(email.trim().toLowerCase());

    if (!user) {
      await verifyPassword(await dummyHash(), password); // equalise timing
      throw new UnauthorizedError(INVALID);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw new AccountLockedError();

    const ok = await verifyPassword(user.passwordHash, password);
    if (!ok) {
      await this.staff.recordFailure(user.id);
      throw new UnauthorizedError(INVALID);
    }
    if (!user.active) throw new UnauthorizedError(INVALID);

    await this.staff.recordSuccess(user.id);
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };
  }

  /**
   * The database, not the token, decides if a session is still valid: the
   * person must be active and the session must not predate a password change.
   */
  async currentStaff(id: string, sessionVersion = 0): Promise<StaffProfile> {
    const user = await this.staff.findActiveById(id);
    if (!user || user.sessionVersion !== sessionVersion) throw new UnauthorizedError();
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }
}
