import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { NotFoundError } from '../../lib/errors.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { AdminCustomersRepository } from './admin-customers.repository.js';
import type { ListCustomersQuery } from './admin-customers.schemas.js';
import type { StaffActor } from './admin-orders.service.js';

/** Read-only customer view for staff. Secrets and lockout state never leave the API. */
export class AdminCustomersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: AdminCustomersRepository,
  ) {}

  private asStaff<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      return fn(tx);
    });
  }

  list(actor: StaffActor, q: ListCustomersQuery) {
    return this.asStaff(actor, async (tx) => {
      const { rows, total } = await this.repo.list(tx, q.q, q.sort, q.page, q.pageSize);
      return {
        items: rows,
        total,
        page: q.page,
        totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
      };
    });
  }

  get(actor: StaffActor, id: string) {
    return this.asStaff(actor, async (tx) => {
      const customer = await this.repo.findOne(tx, id);
      if (!customer) throw new NotFoundError('Customer not found');
      const [stats, orders] = await Promise.all([
        this.repo.stats(tx, id),
        this.repo.recentOrders(tx, id),
      ]);
      const { passwordHash, ...profile } = customer;
      return {
        ...profile,
        hasAccount: passwordHash !== null,
        orderCount: stats.orderCount,
        spentCents: stats.spentCents,
        averageOrderCents: stats.paidOrders ? Math.round(stats.spentCents / stats.paidOrders) : 0,
        orders: orders.map(({ number, items, ...o }) => ({
          ...o,
          orderNumber: formatOrderNumber(number),
          itemCount: items.reduce((n, i) => n + i.quantity, 0),
        })),
      };
    });
  }
}
