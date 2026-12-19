import { render, screen } from '@testing-library/react';
import { CustomerDetail } from './CustomerDetail';

const customer = {
  id: 'c1',
  email: 'arta@example.com',
  name: 'Arta Krasniqi',
  phone: '+383 44 111 222',
  address: 'Rr. Nëna Terezë 10',
  city: 'Prishtinë',
  createdAt: '2026-12-01T10:00:00.000Z',
  lastLoginAt: '2026-12-18T09:00:00.000Z',
  hasAccount: true,
  orderCount: 2,
  spentCents: 30000,
  averageOrderCents: 15000,
  orders: [
    {
      id: 'o2',
      orderNumber: 'RKS-10002',
      status: 'SHIPPED',
      paymentMethod: 'COD',
      totalCents: 20000,
      createdAt: '2026-12-18T10:00:00.000Z',
      itemCount: 2,
    },
  ],
};

describe('CustomerDetail', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows contact details, totals and orders linked to the order page', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(customer)))),
    );
    render(<CustomerDetail id="c1" />);

    expect(await screen.findByRole('heading', { name: 'Arta Krasniqi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'arta@example.com' })).toHaveAttribute(
      'href',
      'mailto:arta@example.com',
    );
    expect(screen.getByText('300,00 €')).toBeInTheDocument();
    expect(screen.getByText('150,00 €')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'RKS-10002' })).toHaveAttribute(
      'href',
      '/admin/orders/o2',
    );
    expect(screen.getByText('Shipped')).toBeInTheDocument();
    expect(screen.getByText(/Rr\. Nëna Terezë 10, Prishtinë/)).toBeInTheDocument();
  });

  it('explains when the customer does not exist', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'x' } }), {
            status: 404,
          }),
        ),
      ),
    );
    render(<CustomerDetail id="nope" />);
    expect(await screen.findByText(/customer not found/i)).toBeInTheDocument();
  });
});
