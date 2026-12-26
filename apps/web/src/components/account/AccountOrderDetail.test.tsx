import { render, screen } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { AccountOrderDetail } from './AccountOrderDetail';

const order = (status: string) => ({
  id: 'o1',
  orderNumber: 'RKS-10001',
  status,
  paymentMethod: 'COD',
  subtotalCents: 4900,
  discountCents: 0,
  deliveryCents: 0,
  totalCents: 4900,
  promotionCode: null,
  shippingAddress: 'Rr. 1',
  shippingCity: 'Prishtinë',
  createdAt: '2026-12-19T10:00:00.000Z',
  items: [
    {
      id: 'i1',
      productName: 'Shirt',
      productNameSq: 'Këmishë',
      size: 'M',
      color: 'Blue',
      quantity: 1,
      unitPriceCents: 4900,
    },
  ],
  history: [],
});

const renderWith = (status: string) => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve(new Response(JSON.stringify(order(status))))),
  );
  render(
    <I18nProvider locale="sq">
      <AccountOrderDetail id="o1" />
    </I18nProvider>,
  );
};

describe('AccountOrderDetail', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('links to the invoice once the order is delivered', async () => {
    renderWith('DELIVERED');
    expect(await screen.findByRole('link', { name: 'Fatura' })).toHaveAttribute(
      'href',
      '/sq/account/orders/o1/invoice',
    );
  });

  it('names products in Albanian on the Albanian site', async () => {
    renderWith('SHIPPED');
    expect(await screen.findByText('Këmishë')).toBeInTheDocument();
    expect(screen.queryByText('Shirt')).not.toBeInTheDocument();
  });

  it('has no invoice link before delivery', async () => {
    renderWith('SHIPPED');
    await screen.findByText('RKS-10001');
    expect(screen.queryByRole('link', { name: 'Fatura' })).not.toBeInTheDocument();
  });
});
