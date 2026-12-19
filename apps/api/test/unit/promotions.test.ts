import { describe, expect, it } from 'vitest';
import { discountFor, normalizeCode } from '../../src/modules/promotions/promotions.schemas.js';

describe('discountFor', () => {
  it('takes a percentage off the subtotal, rounding down to the cent', () => {
    expect(discountFor({ type: 'PERCENT', value: 15 }, 9999)).toBe(1499);
  });

  it('never discounts more than the subtotal', () => {
    expect(discountFor({ type: 'FIXED', value: 5000 }, 3000)).toBe(3000);
    expect(discountFor({ type: 'FIXED', value: 1000 }, 3000)).toBe(1000);
  });
});

describe('normalizeCode', () => {
  it('ignores case and surrounding spaces', () => {
    expect(normalizeCode('  winter20 ')).toBe('WINTER20');
  });
});
