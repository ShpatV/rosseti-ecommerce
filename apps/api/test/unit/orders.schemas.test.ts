import { describe, expect, it } from 'vitest';
import {
  checkoutBodySchema,
  formatOrderNumber,
  mergeLines,
} from '../../src/modules/orders/orders.schemas.js';

const variantId = '3f2b8c1e-6d1a-4c7e-9a55-0b9f2a1c8d01';
const customer = { name: 'Arta', phone: '+38344123456', address: 'Rr. 1', city: 'Prishtina' };

describe('checkoutBodySchema', () => {
  it('accepts a valid body and trims strings', () => {
    const parsed = checkoutBodySchema.parse({
      items: [{ variantId, quantity: 1 }],
      paymentMethod: 'CARD_POS',
      customer: { ...customer, name: '  Arta  ' },
    });

    expect(parsed.customer.name).toBe('Arta');
  });

  it('caps the quantity per line to stop bulk buying in drops', () => {
    const result = checkoutBodySchema.safeParse({
      items: [{ variantId, quantity: 11 }],
      paymentMethod: 'COD',
      customer,
    });

    expect(result.success).toBe(false);
  });

  it('rejects unknown fields so clients cannot set prices or status', () => {
    const result = checkoutBodySchema.safeParse({
      items: [{ variantId, quantity: 1, unitPriceCents: 1 }],
      paymentMethod: 'COD',
      customer,
      status: 'PAID',
    });

    expect(result.success).toBe(false);
  });
});

describe('mergeLines', () => {
  it('merges duplicate variants and sorts by id for a stable lock order', () => {
    const merged = mergeLines([
      { variantId: 'b', quantity: 1 },
      { variantId: 'a', quantity: 2 },
      { variantId: 'b', quantity: 3 },
    ]);

    expect(merged).toEqual([
      { variantId: 'a', quantity: 2 },
      { variantId: 'b', quantity: 4 },
    ]);
  });
});

describe('formatOrderNumber', () => {
  it('prefixes with RKS-', () => {
    expect(formatOrderNumber(10482)).toBe('RKS-10482');
  });
});
