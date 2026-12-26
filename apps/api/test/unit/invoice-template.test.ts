import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INVOICE_SETTINGS,
  formatInvoiceNumber,
  renderInvoice,
  type InvoiceData,
  type InvoiceSettings,
} from '../../src/modules/invoices/invoice-template.js';

const data: InvoiceData = {
  invoiceNumber: 42,
  issuedAt: new Date('2026-12-20T10:00:00Z'),
  orderNumber: 'RKS-10007',
  orderDate: new Date('2026-12-18T09:00:00Z'),
  status: 'DELIVERED',
  paymentMethod: 'COD',
  customer: {
    name: 'Arta <b>Krasniqi</b>',
    phone: '+383 44 123 456',
    email: 'arta@example.com',
    address: 'Rr. Nëna Terezë 10',
    city: 'Prishtinë',
  },
  items: [
    {
      productName: 'Navy Wool Suit',
      sku: 'SUIT-NAVY-50',
      size: '50',
      color: 'Navy',
      quantity: 1,
      unitPriceCents: 29900,
    },
    {
      productName: 'Oxford Shirt',
      sku: 'SHIRT-WHT-M',
      size: 'M',
      color: 'White',
      quantity: 2,
      unitPriceCents: 4900,
    },
  ],
  subtotalCents: 39700,
  discountCents: 2000,
  deliveryCents: 250,
  totalCents: 37950,
  promotionCode: 'WINTER',
};
const shop = {
  name: 'Rosseti',
  address: 'Albi Mall, Kati III',
  city: 'Prishtinë',
  phone: '+383 49 123 456',
  email: 'info@rosseti-ks.com',
  vatNumber: '330000000',
  businessNumber: '811000000',
};
const settings = (
  over: Partial<InvoiceSettings> = {},
  show: Partial<InvoiceSettings['show']> = {},
) => ({
  ...DEFAULT_INVOICE_SETTINGS,
  ...over,
  show: { ...DEFAULT_INVOICE_SETTINGS.show, ...show },
});

describe('invoice numbers', () => {
  it('uses the prefix, year and a zero-padded sequence', () => {
    expect(formatInvoiceNumber('INV-', 42, new Date('2026-12-20T10:00:00Z'))).toBe(
      'INV-2026-00042',
    );
  });
});

describe('renderInvoice', () => {
  it('shows shop, customer, lines and totals, in Albanian by default', () => {
    const html = renderInvoice(data, settings(), shop);

    expect(html).toContain('lang="sq"');
    expect(html).toContain('Faturë');
    expect(html).toContain('INV-2026-00042');
    for (const part of [
      'Rosseti',
      'Albi Mall, Kati III',
      'NUI: 330000000',
      'NRB: 811000000',
      'RKS-10007',
      'Navy Wool Suit',
      'SUIT-NAVY-50',
      '50 · Blu marine',
      '98,00 €',
      '−20,00 €',
      '379,50 €',
      'Para në dorëzim',
    ]) {
      expect(html, part).toContain(part);
    }
    expect(html).toContain('Arta &lt;b&gt;Krasniqi&lt;/b&gt;');
    expect(html).not.toContain('<b>Krasniqi');
  });

  it('includes VAT already in the prices when asked', () => {
    const html = renderInvoice(
      data,
      settings({ vatRatePercent: 18 }, { vatBreakdown: true }),
      shop,
    );
    // 379,50 € incl. 18% VAT -> VAT = 37950 * 18 / 118 = 5789 cents.
    expect(html).toContain('57,89 €');
    expect(html).toContain('TVSH 18%');
  });

  it('hides the parts the admin switched off', () => {
    const html = renderInvoice(
      data,
      settings(
        { language: 'en', footerText: 'Thank you for choosing Rosseti.' },
        { sku: false, vatNumber: false, customerPhone: false, signatures: false },
      ),
      shop,
    );
    expect(html).toContain('Invoice');
    expect(html).not.toContain('SUIT-NAVY-50');
    expect(html).not.toContain('330000000');
    expect(html).not.toContain('+383 44 123 456');
    expect(html).toContain('Thank you for choosing Rosseti.');
    expect(html).not.toContain('Signature');
  });

  it('offers three templates, each with the accent colour', () => {
    const htmls = (['classic', 'modern', 'compact'] as const).map((template) =>
      renderInvoice(data, settings({ template, accentColor: '#7a1f2b' }), shop),
    );
    expect(new Set(htmls).size).toBe(3);
    for (const h of htmls) expect(h).toContain('#7a1f2b');
    expect(htmls[2]).toContain('size: A5');
  });

  it('marks cancelled orders clearly', () => {
    expect(
      renderInvoice({ ...data, status: 'CANCELLED' }, settings({ language: 'en' }), shop),
    ).toContain('CANCELLED');
  });
});

describe('invoice language', () => {
  it('names products and colours in the language of the invoice', () => {
    const items = [{ ...data.items[0]!, productNameSq: 'Kostum leshi blu marine' }];
    const sq = renderInvoice({ ...data, items }, settings({ language: 'sq' }), shop);
    expect(sq).toContain('Kostum leshi blu marine');
    expect(sq).toContain('50 · Blu marine');
    const en = renderInvoice({ ...data, items }, settings({ language: 'en' }), shop);
    expect(en).toContain('Navy Wool Suit');
    expect(en).toContain('50 · Navy');
  });
});
