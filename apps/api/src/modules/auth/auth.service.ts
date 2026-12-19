import { AccountLockedError, UnauthorizedError } from '../../lib/errors.js';
import { dummyHash, verifyPassword } from './password.js';
import type { StaffRepository } from './staff.repository.js';

export interface StaffProfile {
  id: string;
  email: string;
  name: string;
  role: 'ADMIN' | 'STAFF';
}

const INVALID = 'Invalid email or password';

export class AuthService {
  constructor(private readonly staff: StaffRepository) {}

  async login(email: string, password: string): Promise<StaffProfile> {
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
    return { id: user.id, email: user.email, name: user.name, role: user.role };
  }

  /** The database, not the token, decides if a session is still valid. */
  async currentStaff(id: string): Promise<StaffProfile> {
    const user = await this.staff.findActiveById(id);
    if (!user) throw new UnauthorizedError();
    return user;
  }
}
