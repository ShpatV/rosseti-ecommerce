import type { PrismaClient } from '../../db/client.js';
import type { InventoryRepository } from '../inventory/inventory.repository.js';
import { InsufficientStockError } from '../../lib/errors.js';
import { setRlsContext } from '../../db/rls.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import { formatOrderNumber, mergeLines, type CheckoutBody } from './orders.schemas.js';

export type CheckoutInput = CheckoutBody;

export interface CheckoutResult {
  id: string;
  orderNumber: string;
  status: 'CONFIRMED' | 'PENDING_PAYMENT';
  paymentMethod: 'COD' | 'CARD_POS';
  totalCents: number;
  items: { variantId: string; quantity: number; unitPriceCents: number }[];
  createdAt: Date;
}

/**
 * Business layer for checkout. One database transaction does everything:
 * reserve stock -> snapshot prices -> create order -> enqueue fulfillment job.
 * Any failure rolls back all of it.
 */
export class OrderService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly inventory: InventoryRepository,
    private readonly jobs: JobPublisher,
  ) {}

  async checkout(input: CheckoutInput): Promise<CheckoutResult> {
    const lines = mergeLines(input.items);

    return this.prisma.$transaction(
      async (tx) => {
        // Checkout is a trusted server-side operation that writes orders.
        await setRlsContext(tx, { role: 'system' });
        await this.inventory.reserve(tx, lines);

        const variants = await tx.productVariant.findMany({
          where: { id: { in: lines.map((l) => l.variantId) }, product: { status: 'ACTIVE' } },
          select: { id: true, priceCents: true, product: { select: { priceCents: true } } },
        });
        const priceById = new Map(
          variants.map((v) => [v.id, v.priceCents ?? v.product.priceCents]),
        );

        const items = lines.map((l) => {
          const unitPriceCents = priceById.get(l.variantId);
          // Variant exists but its product is not ACTIVE: treat as not for sale.
          if (unitPriceCents === undefined) throw new InsufficientStockError(l.variantId);
          return { ...l, unitPriceCents };
        });
        const totalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
        const status = input.paymentMethod === 'COD' ? 'CONFIRMED' : 'PENDING_PAYMENT';

        const order = await tx.order.create({
          data: {
            status,
            paymentMethod: input.paymentMethod,
            totalCents,
            customerName: input.customer.name,
            customerPhone: input.customer.phone,
            customerEmail: input.customer.email ?? null,
            shippingAddress: input.customer.address,
            shippingCity: input.customer.city,
            items: { create: items },
          },
          select: { id: true, number: true, createdAt: true },
        });

        await this.jobs.publish(tx, JOBS.orderCreated, { orderId: order.id });

        return {
          id: order.id,
          orderNumber: formatOrderNumber(order.number),
          status,
          paymentMethod: input.paymentMethod,
          totalCents,
          items,
          createdAt: order.createdAt,
        };
      },
      { timeout: 10_000, maxWait: 10_000 },
    );
  }
}
