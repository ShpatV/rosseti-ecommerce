import type { Prisma, PrismaClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { localName } from '../../lib/localized.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import {
  customEmailText,
  formatVisit,
  isShopEmail,
  type CustomEmailKind,
} from '../custom-made/custom-emails.js';
import { formatRequestNumber } from '../custom-made/custom-made.schemas.js';
import type { Mailer } from './mailer.js';
import { AlertsRepository } from '../alerts/alerts.repository.js';
import { StockAlertsRepository } from '../stock-alerts/stock-alerts.repository.js';
import { LOW_STOCK_THRESHOLD } from '../catalog/catalog.schemas.js';
import type { AlertSettings } from '../settings/settings.schemas.js';
import {
  formatEuros,
  renderAccountEmail,
  renderBackInStockEmail,
  renderOrderEmail,
  renderStockDigest,
  renderRewardEmail,
  renderSimpleEmail,
  type CustomerEmailKind,
  type EmailKind,
  type EmailOrder,
  type Locale,
  type RenderOptions,
} from './templates.js';
import type {
  EmailCustomizations,
  ResolvedEmail,
} from '../email-templates/email-templates.service.js';

/** Where shop alert settings come from (the settings service in the app). */
export interface AlertSource {
  alertSettings(): Promise<AlertSettings>;
  lowStockThreshold(): Promise<number>;
}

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
    private readonly opts: {
      shopUrl: string;
      shopEmail?: string;
      emails?: EmailCustomizations;
      alerts?: AlertSource;
    },
  ) {}

  /** Who gets shop alerts (admin setting, else SHOP_NOTIFY_EMAIL) and which are on. */
  private async alertPolicy() {
    const a = await this.opts.alerts?.alertSettings();
    return {
      to: a?.notifyEmail || this.opts.shopEmail || null,
      newOrderEmail: a?.newOrderEmail ?? true,
      stockDigest: a?.stockDigest ?? true,
    };
  }

  /** Morning email listing sold-out and low sizes; nothing is sent when stock is fine. */
  async stockDigest(): Promise<void> {
    const policy = await this.alertPolicy();
    if (!policy.to || !policy.stockDigest) return;
    const lowStockAt = (await this.opts.alerts?.lowStockThreshold()) ?? LOW_STOCK_THRESHOLD;
    const stock = await this.system((tx) => new AlertsRepository().stock(tx, lowStockAt, 30));
    if (stock.low + stock.out === 0) return;
    // Fixed English text, in the shop's email look.
    const { look, shop } = await this.custom('ORDER_CONFIRMATION', 'en');
    await this.mailer.send({
      to: policy.to,
      ...renderStockDigest(stock, this.opts.shopUrl, { look, shop }),
    });
  }

  /** Admin wording, look and on/off for one email; built-ins when none is wired. */
  private async custom(kind: CustomerEmailKind, locale: Locale): Promise<ResolvedEmail> {
    return (await this.opts.emails?.resolve(kind, locale)) ?? { enabled: true };
  }

  /** "Send me a test" from the email builder: a sample order, marked as a test. */
  async testEmail(kind: CustomerEmailKind, locale: Locale, to: string): Promise<void> {
    if (!this.opts.emails) return;
    const m = await this.opts.emails.renderSample(kind, locale);
    await this.mailer.send({ to, ...m, subject: `[Test] ${m.subject}` });
  }

  /** Welcome email after sign-up. Claimed via welcomedAt, so it goes out once. */
  async welcome(customerId: string): Promise<void> {
    const c = await this.system(async (tx) => {
      const claimed = await tx.customer.updateMany({
        where: { id: customerId, welcomedAt: null },
        data: { welcomedAt: new Date() },
      });
      if (claimed.count === 0) return null;
      return tx.customer.findUnique({
        where: { id: customerId },
        select: { email: true, name: true, locale: true },
      });
    });
    if (!c) return;
    const locale: Locale = c.locale === 'sq' ? 'sq' : 'en';
    const { enabled, ...custom } = await this.custom('WELCOME', locale);
    if (!enabled) return; // switched off in the email builder
    try {
      await this.mailer.send({
        to: c.email,
        ...renderAccountEmail(
          'WELCOME',
          { customerName: c.name, locale },
          this.opts.shopUrl,
          custom,
        ),
      });
    } catch (err) {
      await this.system((tx) =>
        tx.customer.update({ where: { id: customerId }, data: { welcomedAt: null } }),
      );
      throw err;
    }
  }

  /**
   * Password reset link. Always sent (it cannot be switched off); a retry may
   * send it twice, which is harmless because the token is single-use.
   */
  async passwordReset(customerId: string, token: string): Promise<void> {
    const c = await this.system((tx) =>
      tx.customer.findUnique({
        where: { id: customerId },
        select: { email: true, name: true, locale: true },
      }),
    );
    if (!c) return;
    const locale: Locale = c.locale === 'sq' ? 'sq' : 'en';
    const { texts, look, shop } = await this.custom('PASSWORD_RESET', locale);
    await this.mailer.send({
      to: c.email,
      ...renderAccountEmail('PASSWORD_RESET', { customerName: c.name, locale }, this.opts.shopUrl, {
        texts,
        look,
        shop,
        resetToken: token,
      }),
    });
  }

  /**
   * Tells everyone waiting for a size that it is back. Claims the sign-ups
   * first (once only); if the size sold out again meanwhile, nothing is claimed
   * and they stay on the list. A failed send puts that sign-up back for the retry.
   */
  async backInStock(variantId: string): Promise<void> {
    const { waiting, variant } = await this.system(async (tx) => ({
      waiting: await new StockAlertsRepository().claim(tx, variantId),
      variant: await tx.productVariant.findUnique({
        where: { id: variantId },
        select: {
          size: true,
          color: true,
          product: { select: { name: true, nameSq: true, slug: true } },
        },
      }),
    }));
    if (!waiting.length || !variant) return;
    const failed: string[] = [];
    let firstError: unknown;
    for (const a of waiting) {
      const locale: Locale = a.locale === 'sq' ? 'sq' : 'en';
      const { enabled, ...custom } = await this.custom('BACK_IN_STOCK', locale);
      if (!enabled) continue; // switched off: they are counted as told
      try {
        await this.mailer.send({
          to: a.email,
          ...renderBackInStockEmail(
            {
              productName: localName(locale, variant.product.name, variant.product.nameSq),
              slug: variant.product.slug,
              size: variant.size,
              color: variant.color,
              locale,
            },
            this.opts.shopUrl,
            custom,
          ),
        });
      } catch (err) {
        failed.push(a.id);
        firstError ??= err;
      }
    }
    if (failed.length) {
      await this.system((tx) => new StockAlertsRepository().release(tx, failed));
      throw firstError;
    }
  }

  /** Custom-made: one job per email, so a retry never repeats another one. */
  async customRequest(requestId: string, kind: CustomEmailKind): Promise<void> {
    const r = await this.system((tx) => tx.customRequest.findUnique({ where: { id: requestId } }));
    if (!r) return;
    const forShop = isShopEmail(kind);
    let to = r.customerEmail;
    if (forShop) {
      const policy = await this.alertPolicy();
      to = policy.newOrderEmail ? policy.to : null;
    }
    // The price changed or was withdrawn while the job waited: a newer email covers it.
    if (!to || (kind === 'PRICED' && r.status !== 'PRICED')) return;
    const locale: Locale = !forShop && r.locale === 'sq' ? 'sq' : 'en';
    const { look, shop } = await this.custom('ORDER_CONFIRMATION', locale);
    const text = customEmailText(
      kind,
      {
        id: r.id,
        requestNumber: formatRequestNumber(r.number),
        accessKey: r.accessKey,
        locale,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        garment: r.garment,
        quantity: r.quantity,
        visit: formatVisit(r.visitOn, r.visitTime, locale),
        price: r.priceCents === null ? null : formatEuros(r.priceCents),
        deposit: r.depositCents === null ? null : formatEuros(r.depositCents),
        shopMessage: r.shopMessage,
        changeRequest: r.changeRequest,
      },
      this.opts.shopUrl,
    );
    await this.mailer.send({ to, ...renderSimpleEmail(locale, text, { look, shop }) });
  }

  async orderCreated(orderId: string): Promise<void> {
    const order = await this.load(orderId);
    if (!order) return;
    if (order.email) await this.deliver('ORDER_CONFIRMATION', order.email, order.data);
    const shop = await this.alertPolicy();
    if (shop.to && shop.newOrderEmail) await this.deliver('SHOP_NEW_ORDER', shop.to, order.data);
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

  /** Emails a personal loyalty code. Claimed via emailedAt, so it goes out once. */
  async loyaltyReward(promotionId: string): Promise<void> {
    const claimed = await this.prisma.promotion.updateManyAndReturn({
      where: { id: promotionId, emailedAt: null, emailTo: { not: null } },
      data: { emailedAt: new Date() },
    });
    const p = claimed[0];
    if (!p?.emailTo) return;
    const last = p.phoneKey
      ? await this.system((tx) =>
          tx.order.findFirst({
            where: { customerPhoneKey: p.phoneKey! },
            orderBy: { createdAt: 'desc' },
            select: { customerName: true },
          }),
        )
      : null;
    const name = last?.customerName ?? '';
    const locale: Locale = p.locale === 'sq' ? 'sq' : 'en';
    // Sent because an admin asked for it, so the on/off switch does not apply.
    const custom: RenderOptions = await this.custom('LOYALTY_REWARD', locale);
    try {
      await this.mailer.send({
        to: p.emailTo,
        ...renderRewardEmail(
          {
            code: p.code,
            type: p.type,
            value: p.value,
            endsAt: p.endsAt,
            customerName: name,
            locale,
          },
          this.opts.shopUrl,
          custom,
        ),
      });
    } catch (err) {
      await this.prisma.promotion.update({ where: { id: p.id }, data: { emailedAt: null } });
      throw err;
    }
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
              productNameSq: true,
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
    const { enabled, ...custom } =
      kind === 'SHOP_NEW_ORDER'
        ? // The shop alert keeps its fixed English text but wears the shop's look.
          { ...(await this.custom('ORDER_CONFIRMATION', 'en')), texts: undefined, enabled: true }
        : await this.custom(kind, order.locale);
    if (!enabled) return; // switched off in the email builder
    const claimed = await this.system(
      (tx) =>
        tx.$executeRaw`INSERT INTO "Notification" ("id", "orderId", "kind")
        VALUES (gen_random_uuid(), ${order.id}::uuid, ${kind}::"NotificationKind")
        ON CONFLICT ("orderId", "kind") DO NOTHING`,
    );
    if (claimed === 0) return; // already sent
    try {
      await this.mailer.send({ to, ...renderOrderEmail(kind, order, this.opts.shopUrl, custom) });
    } catch (err) {
      await this.system((tx) => tx.notification.deleteMany({ where: { orderId: order.id, kind } }));
      throw err;
    }
  }
}
