import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { AccountLockedError, NotFoundError, UnauthorizedError } from '../../lib/errors.js';
import { dummyHash, hashPassword, verifyPassword } from '../auth/password.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { CustomersRepository } from './customers.repository.js';
import type { RegisterInput, UpdateProfileInput } from './customers.schemas.js';

const INVALID = 'Invalid email or password';

/**
 * Shopper accounts. Sign-up and sign-in run as the trusted system role;
 * everything after runs as the customer, so RLS confines them to their own rows.
 */
export class CustomersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: CustomersRepository,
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
    return this.asSystem((tx) => this.repo.create(tx, input, hash));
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
