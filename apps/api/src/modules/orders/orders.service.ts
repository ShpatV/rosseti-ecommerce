import { phoneKey } from '../loyalty/loyalty.schemas.js';
import type { PrismaClient } from '../../db/client.js';
import type { InventoryRepository } from '../inventory/inventory.repository.js';
import { InsufficientStockError, PaymentMethodUnavailableError } from '../../lib/errors.js';
import { setRlsContext } from '../../db/rls.js';
import { JOBS, type JobPublisher } from '../../jobs/queue.js';
import { priceNow, SALE_SELECT } from '../catalog/sale.js';
import { LOW_STOCK_THRESHOLD } from '../catalog/catalog.schemas.js';
import type { AppliedPromotion, PromotionsService } from '../promotions/promotions.service.js';
import type { PromotionErrorReason } from '../promotions/promotions.schemas.js';
import {
  deliveryFor,
  formatOrderNumber,
  mergeLines,
  NO_DELIVERY_FEE,
  type CheckoutBody,
  type DeliveryPolicySource,
  fixedDelivery,
  type QuoteBody,
} from './orders.schemas.js';

export type CheckoutInput = CheckoutBody;

export interface CheckoutResult {
  id: string;
  orderNumber: string;
  status: 'CONFIRMED' | 'PENDING_PAYMENT';
  paymentMethod: 'COD' | 'CARD_POS';
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  items: { variantId: string; quantity: number; unitPriceCents: number }[];
  createdAt: Date;
}

export interface QuoteLine {
  variantId: string;
  slug: string;
  name: string;
  nameSq: string | null;
  size: string;
  color: string;
  imageUrl: string | null;
  quantity: number;
  unitPriceCents: number;
  /** The regular price while the product is on sale, else null. */
  wasUnitPriceCents: number | null;
  /** In stock at all. Never the exact count (see CLAUDE.md). */
  available: boolean;
  lowStock: boolean;
}

export interface Quote {
  lines: QuoteLine[];
  /** Variant ids that no longer exist or are not for sale. */
  unavailable: string[];
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotion: Omit<AppliedPromotion, 'id' | 'discountCents'> | null;
  /** Why the code in the request was not applied, if one was sent. */
  promotionError: PromotionErrorReason | null;
  /** 0 = no free-delivery threshold; lets the bag say "add X for free delivery". */
  freeDeliveryFromCents: number;
}

const isUniqueViolation = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';

/**
 * Business layer for checkout. One database transaction does everything:
 * reserve stock -> snapshot prices and names -> create order -> enqueue job.
 * Any failure rolls back all of it.
 */
export class OrderService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly inventory: InventoryRepository,
    private readonly jobs: JobPublisher,
    private readonly delivery: DeliveryPolicySource = fixedDelivery(NO_DELIVERY_FEE),
    private readonly promotions?: PromotionsService,
  ) {}

  private lowStockThreshold() {
    return this.delivery.lowStockThreshold?.() ?? Promise.resolve(LOW_STOCK_THRESHOLD);
  }

  /** Current prices and availability for a browser-held bag. Read-only. */
  async quote(input: QuoteBody): Promise<Quote> {
    const lines = mergeLines(input.items);
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: lines.map((l) => l.variantId) }, product: { status: 'ACTIVE' } },
      select: {
        id: true,
        size: true,
        color: true,
        priceCents: true,
        stockQty: true,
        product: {
          select: {
            slug: true,
            name: true,
            nameSq: true,
            ...SALE_SELECT,
            images: { orderBy: { position: 'asc' }, take: 1, select: { url: true } },
          },
        },
      },
    });
    const byId = new Map(variants.map((v) => [v.id, v]));

    const lowStockAt = await this.lowStockThreshold();
    const quoted: QuoteLine[] = [];
    const unavailable: string[] = [];
    for (const l of lines) {
      const v = byId.get(l.variantId);
      if (!v) {
        unavailable.push(l.variantId);
        continue;
      }
      const price = priceNow(v.product, v.priceCents);
      quoted.push({
        variantId: v.id,
        slug: v.product.slug,
        name: v.product.name,
        nameSq: v.product.nameSq,
        size: v.size,
        color: v.color,
        imageUrl: v.product.images[0]?.url ?? null,
        quantity: l.quantity,
        unitPriceCents: price.priceCents,
        wasUnitPriceCents: price.wasPriceCents,
        available: v.stockQty > 0,
        lowStock: v.stockQty > 0 && v.stockQty <= lowStockAt,
      });
    }
    const subtotalCents = quoted
      .filter((l) => l.available)
      .reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    let discountCents = 0;
    let promotion: Quote['promotion'] = null;
    let promotionError: Quote['promotionError'] = null;
    if (input.code && this.promotions) {
      const result = await this.promotions.evaluate(input.code, subtotalCents, {
        phone: input.phone,
      });
      if (result.ok) {
        const { code, description, type, value } = result.promotion;
        discountCents = result.promotion.discountCents;
        promotion = { code, description, type, value };
      } else {
        promotionError = result.reason;
      }
    }
    // Free-delivery threshold applies to what the shopper actually pays for goods.
    const policy = await this.delivery.delivery();
    const deliveryCents = deliveryFor(subtotalCents - discountCents, policy);
    return {
      lines: quoted,
      unavailable,
      subtotalCents,
      discountCents,
      deliveryCents,
      totalCents: subtotalCents - discountCents + deliveryCents,
      promotion,
      promotionError,
      freeDeliveryFromCents: policy.feeCents > 0 ? policy.freeFromCents : 0,
    };
  }

  /** Places the order. Returns `created: false` when the idempotency key was already used. */
  async checkout(
    input: CheckoutInput,
    customerId?: string,
  ): Promise<CheckoutResult & { created: boolean }> {
    if (input.idempotencyKey) {
      const existing = await this.findByIdempotencyKey(input.idempotencyKey);
      if (existing) return { ...existing, created: false };
    }
    try {
      return { ...(await this.place(input, customerId)), created: true };
    } catch (err) {
      // Two identical submits raced: the loser returns the winner's order.
      if (input.idempotencyKey && isUniqueViolation(err)) {
        const existing = await this.findByIdempotencyKey(input.idempotencyKey);
        if (existing) return { ...existing, created: false };
      }
      throw err;
    }
  }

  private async place(input: CheckoutInput, customerId?: string): Promise<CheckoutResult> {
    const lines = mergeLines(input.items);
    // Read before the transaction so checkout never holds two pool connections.
    const [delivery, methods] = await Promise.all([
      this.delivery.delivery(),
      this.delivery.paymentMethods?.(),
    ]);
    // Before any stock is reserved.
    if (methods && !methods.includes(input.paymentMethod)) {
      throw new PaymentMethodUnavailableError();
    }

    return this.prisma.$transaction(
      async (tx) => {
        // Checkout is a trusted server-side operation that writes orders.
        await setRlsContext(tx, { role: 'system' });
        await this.inventory.reserve(tx, lines);

        const variants = await tx.productVariant.findMany({
          where: { id: { in: lines.map((l) => l.variantId) }, product: { status: 'ACTIVE' } },
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            priceCents: true,
            product: { select: { name: true, nameSq: true, ...SALE_SELECT } },
          },
        });
        const byId = new Map(variants.map((v) => [v.id, v]));

        const items = lines.map((l) => {
          const v = byId.get(l.variantId);
          // Variant exists but its product is not ACTIVE: treat as not for sale.
          if (!v) throw new InsufficientStockError(l.variantId);
          return {
            ...l,
            unitPriceCents: priceNow(v.product, v.priceCents).priceCents,
            productName: v.product.name,
            productNameSq: v.product.nameSq,
            sku: v.sku,
            size: v.size,
            color: v.color,
          };
        });
        const subtotalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
        const promotion =
          input.code && this.promotions
            ? await this.promotions.redeem(tx, input.code, subtotalCents, input.customer.phone)
            : null;
        const discountCents = promotion?.discountCents ?? 0;
        const deliveryCents = deliveryFor(subtotalCents - discountCents, delivery);
        const totalCents = subtotalCents - discountCents + deliveryCents;
        const status = input.paymentMethod === 'COD' ? 'CONFIRMED' : 'PENDING_PAYMENT';

        const order = await tx.order.create({
          data: {
            status,
            customerId: customerId ?? null,
            paymentMethod: input.paymentMethod,
            subtotalCents,
            discountCents,
            deliveryCents,
            totalCents,
            idempotencyKey: input.idempotencyKey ?? null,
            promotionId: promotion?.id ?? null,
            promotionCode: promotion?.code ?? null,
            customerName: input.customer.name,
            customerPhone: input.customer.phone,
            customerPhoneKey: phoneKey(input.customer.phone),
            customerEmail: input.customer.email ?? null,
            locale: input.locale ?? 'en',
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
          subtotalCents,
          discountCents,
          deliveryCents,
          totalCents,
          items: items.map(({ variantId, quantity, unitPriceCents }) => ({
            variantId,
            quantity,
            unitPriceCents,
          })),
          createdAt: order.createdAt,
        };
      },
      { timeout: 10_000, maxWait: 10_000 },
    );
  }

  private async findByIdempotencyKey(key: string): Promise<CheckoutResult | null> {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'system' });
      const o = await tx.order.findUnique({
        where: { idempotencyKey: key },
        include: { items: true },
      });
      if (!o) return null;
      return {
        id: o.id,
        orderNumber: formatOrderNumber(o.number),
        status: o.status as CheckoutResult['status'],
        paymentMethod: o.paymentMethod,
        subtotalCents: o.subtotalCents,
        discountCents: o.discountCents,
        deliveryCents: o.deliveryCents,
        totalCents: o.totalCents,
        items: o.items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          unitPriceCents: i.unitPriceCents,
        })),
        createdAt: o.createdAt,
      };
    });
  }
}
