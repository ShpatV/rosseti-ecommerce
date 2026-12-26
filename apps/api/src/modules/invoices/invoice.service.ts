import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { setRlsContext, type RlsContext } from '../../db/rls.js';
import { ConflictError, NotFoundError } from '../../lib/errors.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import { formatOrderNumber } from '../orders/orders.schemas.js';
import type { SettingsService } from '../settings/settings.service.js';
import {
  formatInvoiceNumber,
  renderInvoice,
  type InvoiceData,
  type InvoiceSettings,
  type InvoiceShop,
} from './invoice-template.js';

const select = {
  id: true,
  number: true,
  status: true,
  paymentMethod: true,
  locale: true,
  createdAt: true,
  customerName: true,
  customerPhone: true,
  customerEmail: true,
  shippingAddress: true,
  shippingCity: true,
  subtotalCents: true,
  discountCents: true,
  deliveryCents: true,
  totalCents: true,
  promotionCode: true,
  invoiceNumber: true,
  invoiceIssuedAt: true,
  items: {
    select: {
      productName: true,
      productNameSq: true,
      sku: true,
      size: true,
      color: true,
      quantity: true,
      unitPriceCents: true,
    },
  },
} as const;

/** Statuses a shopper can get an invoice for: the goods are paid for. */
const CUSTOMER_INVOICEABLE = new Set(['DELIVERED', 'PAID']);

/**
 * Invoices: a number is taken from invoice_number_seq the first time an
 * order's invoice is requested, then never changes. Rendering follows the
 * invoice builder settings and shop details at the time of viewing.
 */
export class InvoiceService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly settings: SettingsService,
    private readonly audit: AuditRepository,
  ) {}

  forStaff(actor: StaffActor, orderId: string) {
    return this.issue(
      { role: actor.role === 'ADMIN' ? 'admin' : 'staff' },
      { id: orderId },
      actor.id,
      () => true,
    );
  }

  forCustomer(customerId: string, orderId: string) {
    // System context, but the order must belong to this customer.
    return this.issue({ role: 'system' }, { id: orderId, customerId }, null, (status) =>
      CUSTOMER_INVOICEABLE.has(status),
    );
  }

  async preview(settings: InvoiceSettings) {
    const shop = await this.shop();
    return { html: renderInvoice(sampleInvoice(), settings, shop) };
  }

  private async shop(): Promise<InvoiceShop> {
    return (await this.settings.shop()) ?? { name: 'Rosseti' };
  }

  private async issue(
    ctx: RlsContext,
    where: { id: string; customerId?: string },
    actorId: string | null,
    canIssue: (status: string) => boolean,
  ) {
    const [settings, shop] = await Promise.all([this.settings.invoiceSettings(), this.shop()]);
    const order = await this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, ctx);
      const o = await tx.order.findFirst({ where, select });
      if (!o) throw new NotFoundError('Order not found');
      if (o.invoiceNumber !== null) return o;
      if (o.status === 'CANCELLED') throw new ConflictError('Cancelled orders get no invoice');
      if (!canIssue(o.status)) {
        throw new ConflictError('The invoice is available once the order is delivered');
      }
      return this.assignNumber(tx, o.id, actorId);
    });
    const data = toInvoiceData(order);
    return {
      invoiceNumber: formatInvoiceNumber(settings.prefix, data.invoiceNumber, data.issuedAt),
      issuedAt: data.issuedAt,
      html: renderInvoice(data, settings, shop),
    };
  }

  private async assignNumber(tx: TransactionClient, orderId: string, actorId: string | null) {
    // Conditional update: two concurrent first views cannot take two numbers.
    await tx.$executeRaw`
      UPDATE "Order"
      SET "invoiceNumber" = nextval('invoice_number_seq'), "invoiceIssuedAt" = now()
      WHERE id = ${orderId}::uuid AND "invoiceNumber" IS NULL`;
    const o = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select });
    await this.audit.record(tx, {
      actorId,
      action: 'invoice.issue',
      entity: 'Order',
      entityId: orderId,
      data: { invoiceNumber: o.invoiceNumber },
    });
    return o;
  }
}

type OrderRow = {
  number: number;
  status: string;
  paymentMethod: 'COD' | 'CARD_POS';
  locale: string;
  createdAt: Date;
  customerName: string;
  customerPhone: string;
  customerEmail: string | null;
  shippingAddress: string;
  shippingCity: string;
  subtotalCents: number;
  discountCents: number;
  deliveryCents: number;
  totalCents: number;
  promotionCode: string | null;
  invoiceNumber: number | null;
  invoiceIssuedAt: Date | null;
  items: InvoiceData['items'];
};

function toInvoiceData(o: OrderRow): InvoiceData {
  return {
    invoiceNumber: o.invoiceNumber!,
    issuedAt: o.invoiceIssuedAt!,
    orderNumber: formatOrderNumber(o.number),
    orderDate: o.createdAt,
    locale: o.locale === 'sq' ? 'sq' : 'en',
    status: o.status,
    paymentMethod: o.paymentMethod,
    customer: {
      name: o.customerName,
      phone: o.customerPhone,
      email: o.customerEmail,
      address: o.shippingAddress,
      city: o.shippingCity,
    },
    items: o.items,
    subtotalCents: o.subtotalCents,
    discountCents: o.discountCents,
    deliveryCents: o.deliveryCents,
    totalCents: o.totalCents,
    promotionCode: o.promotionCode,
  };
}

function sampleInvoice(): InvoiceData {
  return {
    invoiceNumber: 42,
    issuedAt: new Date(),
    orderNumber: 'RKS-10001',
    orderDate: new Date(),
    locale: 'sq',
    status: 'DELIVERED',
    paymentMethod: 'COD',
    customer: {
      name: 'Arta Krasniqi',
      phone: '+383 44 123 456',
      email: 'arta@example.com',
      address: 'Rr. Nëna Terezë 10',
      city: 'Prishtinë',
    },
    items: [
      {
        productName: 'Navy Wool Suit',
        productNameSq: 'Kostum leshi blu marine',
        sku: 'SUIT-NAVY-50',
        size: '50',
        color: 'Navy',
        quantity: 1,
        unitPriceCents: 29900,
      },
      {
        productName: 'White Oxford Shirt',
        productNameSq: 'Këmishë Oxford e bardhë',
        sku: 'SHIRT-WHT-M',
        size: 'M',
        color: 'White',
        quantity: 2,
        unitPriceCents: 4900,
      },
    ],
    subtotalCents: 39700,
    discountCents: 0,
    deliveryCents: 0,
    totalCents: 39700,
    promotionCode: null,
  };
}
