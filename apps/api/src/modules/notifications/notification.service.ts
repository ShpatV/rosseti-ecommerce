import type { Prisma, PrismaClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { Mailer } from './mailer.js';
import { renderOrderEmail, type EmailKind, type EmailOrder } from './templates.js';

const STATUS_EMAIL: Partial<Record<string, EmailKind>> = {
  SHIPPED: 'ORDER_SHIPPED',
  DELIVERED: 'ORDER_DELIVERED',
  CANCELLED: 'ORDER_CANCELLED',
};

/**
 * Sends order emails from background jobs. Each (order, kind) is claimed in
 * the Notification table first, so a retried or duplicated job never sends
 * twice; a failed send releases the claim so the retry can try again.
 */
export class NotificationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly mailer: Mailer,
    private readonly opts: { shopUrl: string; shopEmail?: string },
  ) {}

  async orderCreated(orderId: string): Promise<void> {
    const order = await this.load(orderId);
    if (!order) return;
    if (order.email) await this.deliver('ORDER_CONFIRMATION', order.email, order.data);
    if (this.opts.shopEmail) await this.deliver('SHOP_NEW_ORDER', this.opts.shopEmail, order.data);
  }

  async statusChanged(orderId: string, to: string): Promise<void> {
    const kind = STATUS_EMAIL[to];
    if (!kind) return;
    const order = await this.load(orderId);
    if (!order?.email) return;
    // Jobs can run in any order: the confirmation always goes first.
    await this.deliver('ORDER_CONFIRMATION', order.email, order.data);
    await this.deliver(kind, order.email, order.data);
  }

  private system<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) {
    return this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'system' });
      return fn(tx);
    });
  }

  private async load(id: string) {
    const o = await this.system((tx) =>
      tx.order.findUnique({
        where: { id },
        include: {
          items: {
            select: {
              productName: true,
              size: true,
              color: true,
              quantity: true,
              unitPriceCents: true,
            },
          },
          customer: { select: { email: true } },
        },
      }),
    );
    if (!o) return null;
    const data: EmailOrder = {
      id: o.id,
      orderNumber: formatOrderNumber(o.number),
      locale: o.locale === 'sq' ? 'sq' : 'en',
      customerName: o.customerName,
      customerPhone: o.customerPhone,
      shippingAddress: o.shippingAddress,
      shippingCity: o.shippingCity,
      paymentMethod: o.paymentMethod,
      subtotalCents: o.subtotalCents,
      discountCents: o.discountCents,
      deliveryCents: o.deliveryCents,
      totalCents: o.totalCents,
      promotionCode: o.promotionCode,
      hasAccount: o.customerId !== null,
      items: o.items,
    };
    return { data, email: o.customerEmail ?? o.customer?.email ?? null };
  }

  private async deliver(kind: EmailKind, to: string, order: EmailOrder) {
    const claimed = await this.system(
      (tx) =>
        tx.$executeRaw`INSERT INTO "Notification" ("id", "orderId", "kind")
        VALUES (gen_random_uuid(), ${order.id}::uuid, ${kind}::"NotificationKind")
        ON CONFLICT ("orderId", "kind") DO NOTHING`,
    );
    if (claimed === 0) return; // already sent
    try {
      await this.mailer.send({ to, ...renderOrderEmail(kind, order, this.opts.shopUrl) });
    } catch (err) {
      await this.system((tx) => tx.notification.deleteMany({ where: { orderId: order.id, kind } }));
      throw err;
    }
  }
}
