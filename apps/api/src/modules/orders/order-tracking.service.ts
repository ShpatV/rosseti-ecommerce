import type { PrismaClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import { NotFoundError } from '../../lib/errors.js';
import { phoneKey } from '../loyalty/loyalty.schemas.js';
import type { OrderTrackingRepository } from './order-tracking.repository.js';
import { formatOrderNumber, type TrackOrderInput } from './orders.schemas.js';

/**
 * Lets a guest see where their order is with what they already have: the order number
 * and the phone or email they gave. Shows no name, address or contact details, and
 * answers the same "not found" whichever half is wrong.
 */
export class OrderTrackingService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: OrderTrackingRepository,
  ) {}

  async track(input: TrackOrderInput) {
    const order = await this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: 'system' });
      return this.repo.findByNumber(tx, input.orderNumber);
    });
    if (!order || !contactMatches(order, input.contact)) {
      throw new NotFoundError('We could not find an order with these details');
    }
    return {
      orderNumber: formatOrderNumber(order.number),
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      deliveryCents: order.deliveryCents,
      totalCents: order.totalCents,
      shippingCity: order.shippingCity,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items: order.items,
    };
  }
}

export function contactMatches(
  order: { customerPhoneKey: string; customerEmail: string | null },
  contact: string,
) {
  if (contact.includes('@')) {
    return !!order.customerEmail && order.customerEmail.toLowerCase() === contact.toLowerCase();
  }
  return phoneKey(contact) === order.customerPhoneKey;
}
