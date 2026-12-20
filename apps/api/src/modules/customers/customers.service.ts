import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import { setRlsContext } from '../../db/rls.js';
import {
  AccountLockedError,
  InvalidResetLinkError,
  NotFoundError,
  UnauthorizedError,
} from '../../lib/errors.js';
import { dummyHash, hashPassword, verifyPassword } from '../auth/password.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { CustomersRepository } from './customers.repository.js';
import type { GoogleProfile } from './google.js';
import type { RegisterInput, UpdateProfileInput } from './customers.schemas.js';

const INVALID = 'Invalid email or password';
export const RESET_LINK_MINUTES = 60;
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Shopper accounts. Sign-up and sign-in run as the trusted system role;
 * everything after runs as the customer, so RLS confines them to their own rows.
 */
export class CustomersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: CustomersRepository,
    private readonly jobs: JobPublisher,
  ) {}

  private asSystem<T>(fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'system' });
      return fn(tx);
    });
  }

  private asCustomer<T>(customerId: string, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'customer', customerId });
      return fn(tx);
    });
  }

  async register(input: RegisterInput) {
    const hash = await hashPassword(input.password);
    return this.asSystem(async (tx) => {
      const profile = await this.repo.create(tx, input, hash);
      await this.jobs.publish(tx, JOBS.customerWelcome, { customerId: profile.id });
      return profile;
    });
  }

  /**
   * Emails a one-hour reset link if the address has an account. The caller
   * answers the same either way, so the form cannot be used to find accounts.
   * The raw token only travels in the job (to the email); the table keeps its hash.
   */
  async forgotPassword(email: string): Promise<void> {
    await this.asSystem(async (tx) => {
      const user = await this.repo.findByEmail(tx, email);
      if (!user) return;
      const token = randomBytes(32).toString('base64url');
      await this.repo.createResetToken(
        tx,
        user.id,
        sha256(token),
        new Date(Date.now() + RESET_LINK_MINUTES * 60_000),
      );
      await this.jobs.publish(tx, JOBS.customerPasswordReset, { customerId: user.id, token });
    });
  }

  /** Sets a new password from a reset link and returns the profile to sign in. */
  async resetPassword(token: string, password: string) {
    const hash = await hashPassword(password);
    const id = await this.asSystem(async (tx) => {
      const customerId = await this.repo.consumeResetToken(tx, sha256(token));
      if (!customerId) return null;
      await this.repo.setPassword(tx, customerId, hash);
      return customerId;
    });
    if (!id) throw new InvalidResetLinkError();
    return this.profile(id);
  }

  async login(email: string, password: string) {
    const user = await this.asSystem((tx) => this.repo.findByEmail(tx, email));
    if (!user?.passwordHash) {
      await verifyPassword(await dummyHash(), password); // equalise timing
      throw new UnauthorizedError(INVALID);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) throw new AccountLockedError();
    if (!(await verifyPassword(user.passwordHash, password))) {
      await this.asSystem((tx) => this.repo.recordFailure(tx, user.id));
      throw new UnauthorizedError(INVALID);
    }
    await this.asSystem((tx) => this.repo.recordSuccess(tx, user.id));
    return this.profile(user.id);
  }

  /**
   * Signs in with a Google account Google has verified. Found by Google id
   * first; otherwise the account with the same (verified) email is linked, so
   * earlier orders stay with the shopper; otherwise a new account is created.
   */
  async signInWithGoogle(profile: GoogleProfile, locale: string) {
    if (!profile.emailVerified) throw new UnauthorizedError('Google email is not verified');
    const email = profile.email.trim().toLowerCase();
    const id = await this.asSystem(async (tx) => {
      const known = await this.repo.findByGoogleSub(tx, profile.sub);
      if (known) {
        await this.repo.recordSuccess(tx, known.id);
        return known.id;
      }
      const byEmail = await this.repo.findByEmail(tx, email);
      if (byEmail) {
        await this.repo.linkGoogle(tx, byEmail.id, profile.sub);
        return byEmail.id;
      }
      const created = await this.repo.createFromGoogle(tx, {
        email,
        name: profile.name.trim().slice(0, 120) || email,
        googleSub: profile.sub,
        locale,
      });
      await this.jobs.publish(tx, JOBS.customerWelcome, { customerId: created.id });
      return created.id;
    });
    return this.profile(id);
  }

  /** Current session version, or null if the account no longer exists. */
  sessionVersion(customerId: string) {
    return this.asSystem((tx) => this.repo.sessionVersion(tx, customerId));
  }

  async profile(customerId: string) {
    const p = await this.asCustomer(customerId, (tx) => this.repo.findProfile(tx, customerId));
    // Account deleted since the cookie was issued.
    if (!p) throw new UnauthorizedError();
    return p;
  }

  updateProfile(customerId: string, input: UpdateProfileInput) {
    return this.asCustomer(customerId, (tx) => this.repo.updateProfile(tx, customerId, input));
  }

  orders(customerId: string) {
    return this.asCustomer(customerId, async (tx) =>
      (await this.repo.listOrders(tx, customerId)).map(({ number, items, ...o }) => ({
        ...o,
        orderNumber: formatOrderNumber(number),
        itemCount: items.reduce((n, i) => n + i.quantity, 0),
      })),
    );
  }

  order(customerId: string, id: string) {
    return this.asCustomer(customerId, async (tx) => {
      const o = await this.repo.findOrder(tx, customerId, id);
      if (!o) throw new NotFoundError('Order not found');
      const { number, ...rest } = o;
      return { ...rest, orderNumber: formatOrderNumber(number) };
    });
  }
}
