import { describe, expect, it } from 'vitest';
import {
  formatEuros,
  renderOrderEmail,
  type EmailOrder,
} from '../../src/modules/notifications/templates.js';

const order: EmailOrder = {
  id: 'o1',
  orderNumber: 'RKS-10001',
  locale: 'en',
  customerName: 'Arta <script>alert(1)</script>',
  customerPhone: '+383 44 123 456',
  shippingAddress: 'Rr. Nëna Terezë 10',
  shippingCity: 'Prishtinë',
  paymentMethod: 'COD',
  subtotalCents: 123456,
  discountCents: 1000,
  deliveryCents: 0,
  totalCents: 122456,
  promotionCode: 'WINTER',
  items: [
    { productName: 'Navy Wool Suit', size: 'M', color: 'Navy', quantity: 2, unitPriceCents: 61728 },
  ],
};
const SHOP = 'https://rosseti-ks.com';

describe('formatEuros', () => {
  it('matches the shop: 1.234,56 €', () => {
    expect(formatEuros(123456)).toBe('1.234,56 €');
    expect(formatEuros(0)).toBe('0,00 €');
    expect(formatEuros(-1000)).toBe('-10,00 €');
  });
});

describe('renderOrderEmail', () => {
  it('confirms an order in English with lines, totals and payment', () => {
    const m = renderOrderEmail('ORDER_CONFIRMATION', order, SHOP);
    expect(m.subject).toBe('Order RKS-10001 confirmed');
    for (const part of [
      'Navy Wool Suit',
      'M · Navy × 2',
      '1.234,56 €',
      '-10,00 €',
      '1.224,56 €',
      'Cash on delivery',
      'WINTER',
    ]) {
      expect(m.text).toContain(part);
      expect(m.html).toContain(part);
    }
    expect(m.text).toContain('Rr. Nëna Terezë 10, Prishtinë');
  });

  it('never lets shopper input become HTML', () => {
    const m = renderOrderEmail('ORDER_CONFIRMATION', order, SHOP);
    expect(m.html).not.toContain('<script>');
    expect(m.html).toContain('&lt;script&gt;');
  });

  it('writes to Albanian shoppers in Albanian', () => {
    const sq = { ...order, locale: 'sq' as const };
    expect(renderOrderEmail('ORDER_CONFIRMATION', sq, SHOP).subject).toBe(
      'Porosia RKS-10001 u konfirmua',
    );
    expect(renderOrderEmail('ORDER_SHIPPED', sq, SHOP).subject).toBe(
      'Porosia RKS-10001 është në rrugë',
    );
    expect(renderOrderEmail('ORDER_CONFIRMATION', sq, SHOP).html).toContain('Para në dorëzim');
    expect(renderOrderEmail('ORDER_CONFIRMATION', sq, SHOP).html).toContain('lang="sq"');
  });

  it('links signed-in shoppers to the order in the right language', () => {
    const m = renderOrderEmail('ORDER_SHIPPED', { ...order, locale: 'sq', hasAccount: true }, SHOP);
    expect(m.html).toContain(`${SHOP}/sq/account/orders/o1`);
    const guest = renderOrderEmail('ORDER_SHIPPED', order, SHOP);
    expect(guest.html).not.toContain('/account/orders/');
  });

  it('has a message for every customer event and an English alert for the shop', () => {
    expect(renderOrderEmail('ORDER_DELIVERED', order, SHOP).subject).toBe(
      'Order RKS-10001 delivered',
    );
    expect(renderOrderEmail('ORDER_CANCELLED', order, SHOP).subject).toBe(
      'Order RKS-10001 cancelled',
    );
    const alert = renderOrderEmail('SHOP_NEW_ORDER', { ...order, locale: 'sq' }, SHOP);
    expect(alert.subject).toBe('New order RKS-10001 · 1.224,56 €');
    expect(alert.text).toContain('+383 44 123 456');
    expect(alert.html).toContain(`${SHOP}/admin/orders/o1`);
  });
});
