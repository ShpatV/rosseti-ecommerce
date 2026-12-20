import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { OrderDetail } from './OrderDetail';

const order = (over = {}) => ({
  id: 'o1',
  orderNumber: 'RKS-10001',
  status: 'CONFIRMED',
  paymentMethod: 'CARD_POS',
  subtotalCents: 20000,
  discountCents: 0,
  deliveryCents: 200,
  totalCents: 20200,
  customerName: 'Arta Krasniqi',
  customerPhone: '+383 44 123 456',
  customerEmail: null,
  shippingAddress: 'Rr. Nëna Terezë 10',
  shippingCity: 'Prishtinë',
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
  items: [
    {
      id: 'i1',
      variantId: 'v1',
      productName: 'Navy Wool Suit',
      sku: 'RKS-NWS-M',
      size: 'M',
      color: 'Navy',
      quantity: 2,
      unitPriceCents: 10000,
    },
  ],
  nextStatuses: ['SHIPPED', 'CANCELLED'],
  history: [],
  paymentStatus: 'AWAITING',
  paidAt: null,
  payments: [],
  ...over,
});

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('OrderDetail', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the customer with a call link, the lines and totals', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(order())),
    );
    render(<OrderDetail id="o1" />);

    expect(await screen.findByRole('heading', { name: /RKS-10001/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+383 44 123 456' })).toHaveAttribute(
      'href',
      'tel:+38344123456',
    );
    expect(screen.getByText('Navy Wool Suit')).toBeInTheDocument();
    expect(screen.getByText('202,00 €')).toBeInTheDocument();
    expect(screen.getByText(/card on delivery/i)).toBeInTheDocument();
  });

  it('marks the order as shipped with a note', async () => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? reply(
            order({
              status: 'SHIPPED',
              nextStatuses: ['DELIVERED', 'CANCELLED'],
              history: [
                {
                  from: 'CONFIRMED',
                  to: 'SHIPPED',
                  note: 'Postex 123',
                  actor: 'shop@rosseti-ks.com',
                  at: '2026-12-19T11:00:00.000Z',
                },
              ],
            }),
          )
        : reply(order()),
    );
    vi.stubGlobal('fetch', fetch);
    render(<OrderDetail id="o1" />);

    await userEvent.type(await screen.findByLabelText(/note/i), 'Postex 123');
    await userEvent.click(screen.getByRole('button', { name: /mark as shipped/i }));

    expect(await screen.findByRole('button', { name: /mark as delivered/i })).toBeInTheDocument();
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(String(init!.body))).toEqual({ status: 'SHIPPED', note: 'Postex 123' });
    expect(screen.getByText(/postex 123/i)).toBeInTheDocument();
  });

  it('asks for a second click before cancelling', async () => {
    const fetch = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? reply(order({ status: 'CANCELLED', nextStatuses: [] }))
        : reply(order()),
    );
    vi.stubGlobal('fetch', fetch);
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByRole('button', { name: /cancel order/i }));
    expect(fetch.mock.calls.filter(([, i]) => i?.method === 'POST')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: /yes, cancel and restock/i }));

    await waitFor(() =>
      expect(fetch.mock.calls.filter(([, i]) => i?.method === 'POST')).toHaveLength(1),
    );
  });

  it('explains a conflict when someone else changed the order', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? reply({ code: 'INVALID_TRANSITION', message: 'This order was just changed.' }, 409)
          : reply(order()),
      ),
    );
    render(<OrderDetail id="o1" />);

    await userEvent.click(await screen.findByRole('button', { name: /mark as shipped/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/just changed/i);
  });
});
