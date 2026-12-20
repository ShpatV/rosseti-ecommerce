import type { RestockNotifier } from '../stock-alerts/stock-alerts.service.js';
import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { InvalidTransitionError, NotFoundError } from '../../lib/errors.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { InventoryRepository } from '../inventory/inventory.repository.js';
import { lowStockOf, type StockPolicy } from '../catalog/catalog.schemas.js';
import type { PromotionsService } from '../promotions/promotions.service.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { AdminOrdersRepository } from './admin-orders.repository.js';
import {
  ORDER_GROUPS,
  ORDER_STATUSES,
  TRANSITIONS,
  type ListInventoryQuery,
  type ListOrdersQuery,
  type OrderStatus,
} from './admin-orders.schemas.js';

export interface StaffActor {
  id: string;
  role: 'ADMIN' | 'STAFF';
}

/**
 * Back-office order handling. Status changes are conditional updates (no lost
 * updates between two staff), audited, and announced as a job, all in one
 * transaction. Cancelling returns the stock.
 */
export class AdminOrdersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: AdminOrdersRepository,
    private readonly inventory: InventoryRepository,
    private readonly audit: AuditRepository,
    private readonly jobs: JobPublisher,
    private readonly promotions?: PromotionsService,
    private readonly stock?: StockPolicy,
    private readonly restock?: RestockNotifier,
  ) {}

  private asStaff<T>(actor: StaffActor, fn: (tx: TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      return fn(tx);
    });
  }

  listOrders(actor: StaffActor, q: ListOrdersQuery) {
    return this.asStaff(actor, async (tx) => {
      const search = await this.repo.searchWhere(tx, q.q);
      const statuses = q.status ? [q.status] : q.group ? [...ORDER_GROUPS[q.group]] : undefined;
      const where = { ...search, ...(statuses ? { status: { in: statuses } } : {}) };
      const { rows, total, grouped } = await this.repo.listOrders(tx, where, q.page, q.pageSize);
      const counts = Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
        OrderStatus,
        number
      >;
      for (const g of grouped) counts[g.status] = g._count._all;
      return {
        items: rows.map(({ items, number, ...o }) => ({
          ...o,
          orderNumber: formatOrderNumber(number),
          itemCount: items.reduce((n, i) => n + i.quantity, 0),
        })),
        total,
        page: q.page,
        totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
        counts,
      };
    });
  }

  getOrder(actor: StaffActor, id: string) {
    return this.asStaff(actor, (tx) => this.detail(tx, id));
  }

  changeStatus(actor: StaffActor, id: string, to: OrderStatus, note?: string) {
    return this.asStaff(actor, async (tx) => {
      const order = await this.repo.findOrder(tx, id);
      if (!order) throw new NotFoundError('Order not found');
      const from = order.status;
      if (!TRANSITIONS[from].includes(to)) {
        throw new InvalidTransitionError(`An order that is ${from} cannot become ${to}`);
      }
      if (!(await this.repo.moveStatus(tx, id, from, to))) {
        throw new InvalidTransitionError('This order was just changed by someone else. Reload it.');
      }
      if (to === 'CANCELLED') {
        await this.inventory.release(
          tx,
          order.items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        );
        await this.restock?.afterRestock(
          tx,
          order.items.map((i) => i.variantId),
        );
        if (order.promotionId) await this.promotions?.release(tx, order.promotionId);
      }
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'order.status',
        entity: 'Order',
        entityId: id,
        data: { from, to, ...(note ? { note } : {}) },
      });
      await this.jobs.publish(tx, JOBS.orderStatusChanged, { orderId: id, from, to });
      return this.detail(tx, id);
    });
  }

  async listInventory(q: ListInventoryQuery, actor: StaffActor) {
    const lowStockAt = await lowStockOf(this.stock);
    const { rows, total, counts } = await this.asStaff(actor, (tx) =>
      this.repo.listInventory(q, lowStockAt, tx),
    );
    return {
      items: rows.map(({ product, ...v }) => ({
        ...v,
        productId: product.id,
        productName: product.name,
        productStatus: product.status,
      })),
      total,
      page: q.page,
      totalPages: Math.max(1, Math.ceil(total / q.pageSize)),
      counts,
    };
  }

  private async detail(tx: TransactionClient, id: string) {
    const order = await this.repo.findOrder(tx, id);
    if (!order) throw new NotFoundError('Order not found');
    const { number, ...rest } = order;
    return {
      ...rest,
      orderNumber: formatOrderNumber(number),
      nextStatuses: TRANSITIONS[order.status],
      history: await this.repo.history(tx, id),
    };
  }
}
