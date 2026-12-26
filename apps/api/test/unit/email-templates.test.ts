import { describe, expect, it } from 'vitest';
import {
  defaultTexts,
  formatEuros,
  renderBackInStockEmail,
  renderOrderEmail,
  renderRewardEmail,
  rewardMessage,
  type EmailOrder,
  type RewardDetails,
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

  it('names products in the language of the email, English when there is no Albanian name', () => {
    const items = [
      { ...order.items[0]!, productNameSq: 'Kostum leshi blu marine' },
      { ...order.items[0]!, productName: 'Linen Scarf', productNameSq: ' ' },
    ];
    const sq = renderOrderEmail('ORDER_CONFIRMATION', { ...order, locale: 'sq', items }, SHOP);
    expect(sq.html).toContain('Kostum leshi blu marine');
    expect(sq.text).not.toContain('Navy Wool Suit');
    expect(sq.text).toContain('Linen Scarf');
    const alert = renderOrderEmail('SHOP_NEW_ORDER', { ...order, locale: 'sq', items }, SHOP);
    expect(alert.html).toContain('Navy Wool Suit');
  });

  it('names colours in Albanian in Albanian emails only', () => {
    const sq = renderOrderEmail('ORDER_CONFIRMATION', { ...order, locale: 'sq' }, SHOP);
    expect(sq.html).toContain('M · Blu marine × 2');
    expect(sq.text).toContain('M · Blu marine × 2');
    const alert = renderOrderEmail('SHOP_NEW_ORDER', { ...order, locale: 'sq' }, SHOP);
    expect(alert.text).toContain('M · Navy × 2');
    const back = { productName: 'Suit', slug: 'suit', size: '50', color: 'Navy' };
    expect(renderBackInStockEmail({ ...back, locale: 'sq' }, SHOP).text).toContain('(Blu marine)');
    expect(renderBackInStockEmail({ ...back, locale: 'en' }, SHOP).text).toContain('(Navy)');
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

  it('gives guests a tracking link with their order number filled in', () => {
    const guest = renderOrderEmail('ORDER_SHIPPED', order, SHOP);
    expect(guest.html).toContain(`${SHOP}/track-order?order=RKS-10001`);
    expect(guest.html).toContain('Track your order');
    expect(guest.text).toContain(`${SHOP}/track-order?order=RKS-10001`);
    const sq = renderOrderEmail('ORDER_SHIPPED', { ...order, locale: 'sq' }, SHOP);
    expect(sq.html).toContain(`${SHOP}/sq/track-order?order=RKS-10001`);
    expect(sq.html).toContain('Gjurmo porosinë');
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

describe('admin-customised emails', () => {
  const reward: RewardDetails = {
    code: 'ROS-ABCDEFGH',
    type: 'PERCENT',
    value: 15,
    endsAt: new Date('2027-01-20T12:00:00Z'),
    customerName: 'Arta',
    locale: 'en',
  };

  it('uses the admin text with placeholders, keeping it plain text', () => {
    const m = renderOrderEmail('ORDER_SHIPPED', { ...order, customerName: 'Arta' }, SHOP, {
      texts: {
        subject: '{name}, order {order} ships today',
        body: 'Hi {name},\nyour parcel ({total}) is on its way. <b>Thanks!</b>',
      },
    });

    expect(m.subject).toBe('Arta, order RKS-10001 ships today');
    expect(m.text).toContain('Hi Arta,\nyour parcel (1.224,56 €) is on its way. <b>Thanks!</b>');
    expect(m.html).toContain(
      'Hi Arta,<br>your parcel (1.224,56 €) is on its way. &lt;b&gt;Thanks!&lt;/b&gt;',
    );
    // Order details stay below the admin's text.
    expect(m.html).toContain('Navy Wool Suit');
  });

  it('offers three looks, each using the accent colour', () => {
    const look = (design: 'classic' | 'minimal' | 'bold') =>
      renderOrderEmail('ORDER_CONFIRMATION', order, SHOP, {
        look: { design, accentColor: '#7a1f2b' },
      }).html;

    expect(look('classic')).toContain('background:#f4f2ee');
    expect(look('minimal')).not.toContain('background:#f4f2ee');
    expect(look('bold')).toContain('background:#7a1f2b;color:#ffffff');
    for (const d of ['classic', 'minimal', 'bold'] as const) {
      expect(look(d)).toContain('#7a1f2b');
    }
  });

  it('signs off with the shop details and an optional note', () => {
    const m = renderOrderEmail('ORDER_CONFIRMATION', order, SHOP, {
      shop: {
        name: 'Rosseti KS',
        address: 'Rr. Garibaldi 5',
        city: 'Prishtinë',
        phone: '+383 49 000 000',
        email: 'info@rosseti-ks.com',
      },
      look: { design: 'classic', accentColor: '#141414', footerNote: 'Free alterations in store.' },
    });

    expect(m.text).toContain(
      'Rosseti KS · Rr. Garibaldi 5, Prishtinë · +383 49 000 000 · info@rosseti-ks.com',
    );
    expect(m.text).toContain('Free alterations in store.');
    expect(m.html).toContain('Free alterations in store.');
  });

  it('has editable defaults for every customer email in both languages', () => {
    for (const locale of ['en', 'sq'] as const) {
      for (const kind of [
        'ORDER_CONFIRMATION',
        'ORDER_SHIPPED',
        'ORDER_DELIVERED',
        'ORDER_CANCELLED',
        'LOYALTY_REWARD',
      ] as const) {
        const t = defaultTexts(kind, locale);
        expect(t.subject.length).toBeGreaterThan(5);
        expect(t.body.length).toBeGreaterThan(10);
      }
    }
    // Defaults render exactly as before.
    expect(renderOrderEmail('ORDER_CONFIRMATION', order, SHOP).subject).toBe(
      'Order RKS-10001 confirmed',
    );
  });

  it('uses the admin text for loyalty messages and emails', () => {
    const texts = { subject: 'A gift: {offer}', body: '{name}, use {code} for {offer}{until}.' };
    expect(rewardMessage(reward, texts)).toBe(
      'Arta, use ROS-ABCDEFGH for 15% off, valid until 20.01.2027.',
    );
    const m = renderRewardEmail(reward, SHOP, { texts });
    expect(m.subject).toBe('A gift: 15% off');
    expect(m.html).toContain('ROS-ABCDEFGH');
  });
});
