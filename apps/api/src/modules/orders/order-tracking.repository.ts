import type { TransactionClient } from '../../db/client.js';

export class OrderTrackingRepository {
  /** Everything the tracking page shows, plus the contact fields to check against. */
  findByNumber(tx: TransactionClient, number: number) {
    return tx.order.findUnique({
      where: { number },
      select: {
        number: true,
        status: true,
        paymentStatus: true,
        paymentMethod: true,
        subtotalCents: true,
        discountCents: true,
        deliveryCents: true,
        totalCents: true,
        shippingCity: true,
        createdAt: true,
        updatedAt: true,
        customerPhoneKey: true,
        customerEmail: true,
        items: {
          orderBy: { id: 'asc' },
          select: {
            productName: true,
            productNameSq: true,
            size: true,
            color: true,
            quantity: true,
            unitPriceCents: true,
          },
        },
      },
    });
  }
}
