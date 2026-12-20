import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrderList } from './OrderList';

const page = {
  items: [
    {
      id: 'o1',
      orderNumber: 'RKS-10002',
      status: 'CONFIRMED',
      paymentMethod: 'COD',
      totalCents: 24900,
      customerName: 'Besnik Gashi',
      customerPhone: '+383 49 222 222',
      shippingCity: 'Prizren',
      itemCount: 2,
      createdAt: '2026-12-19T10:00:00.000Z',
      paymentStatus: 'FAILED',
    },
  ],
  total: 1,
  page: 1,
  totalPages: 1,
  counts: {
    PENDING_PAYMENT: 1,
    CONFIRMED: 3,
    PAID: 0,
    SHIPPED: 2,
    DELIVERED: 5,
    CANCELLED: 0,
  },
  paymentCounts: { AWAITING: 6, ATTEMPTING: 0, FAILED: 1, PAID: 4, REFUNDED: 0, CANCELLED: 0 },
};

describe('OrderList', () => {
  let fetch: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetch = vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify(page), { status: 200 })),
      );
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows orders with customer, total and a link to the detail', async () => {
    render(<OrderList />);

    const link = await screen.findByRole('link', { name: 'RKS-10002' });
    expect(link).toHaveAttribute('href', '/admin/orders/o1');
    expect(screen.getByText('Besnik Gashi')).toBeInTheDocument();
    expect(screen.getByText('249,00 €')).toBeInTheDocument();
  });

  it('filters by status tab with counts, and searches', async () => {
    render(<OrderList />);

    await userEvent.click(await screen.findByRole('tab', { name: /to ship \(4\)/i }));
    await waitFor(() => expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('group=open'));

    await userEvent.type(screen.getByRole('searchbox'), 'besnik');
    await waitFor(() => expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('q=besnik'));
  });

  it('shows the payment status and filters by it, starting from the link', async () => {
    render(<OrderList initialPayment="FAILED" />);
    await screen.findByRole('link', { name: 'RKS-10002' });
    expect(String(fetch.mock.calls[0]?.[0])).toContain('payment=FAILED');
    expect(screen.getByText('Payment failed')).toBeInTheDocument();

    const select = screen.getByLabelText('Payment');
    expect(select).toHaveValue('FAILED');
    expect(screen.getByRole('option', { name: 'Awaiting payment (6)' })).toBeInTheDocument();
    await userEvent.selectOptions(select, 'PAID');
    await waitFor(() => expect(String(fetch.mock.calls.at(-1)?.[0])).toContain('payment=PAID'));
    await userEvent.selectOptions(select, '');
    await waitFor(() => expect(String(fetch.mock.calls.at(-1)?.[0])).not.toContain('payment='));
  });
});
