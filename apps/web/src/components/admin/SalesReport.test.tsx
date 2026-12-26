import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SalesReport } from './SalesReport';

const report = {
  range: { from: '2026-12-14', to: '2026-12-20' },
  totals: {
    revenueCents: 65000,
    orders: 3,
    averageOrderCents: 21667,
    units: 4,
    discountCents: 4000,
    cancelledOrders: 1,
  },
  previous: { revenueCents: 50000, orders: 3 },
  daily: [
    { date: '2026-12-14', revenueCents: 20000, orders: 1 },
    { date: '2026-12-15', revenueCents: 45000, orders: 2 },
  ],
  topProducts: [{ productId: 'p1', name: 'Navy Suit', units: 3, revenueCents: 60000 }],
  byPayment: [{ method: 'COD', orders: 3, revenueCents: 65000 }],
  byCity: [{ city: 'Prizren', orders: 1, revenueCents: 36000 }],
};

describe('SalesReport', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows totals with the change against the previous period', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(report)))),
    );
    render(<SalesReport />);

    const revenue = await screen.findByRole('group', { name: /revenue/i });
    expect(within(revenue).getByText('650,00 €')).toBeInTheDocument();
    expect(revenue).toHaveTextContent(/\+30%\s*vs previous period/i);
    expect(screen.getByRole('group', { name: /average order/i })).toHaveTextContent('216,67 €');
  });

  it('draws daily revenue with an accessible table behind it', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(report)))),
    );
    render(<SalesReport />);

    expect(await screen.findByRole('img', { name: /daily revenue/i })).toBeInTheDocument();
    const table = screen.getByRole('table', { name: /daily revenue/i });
    expect(within(table).getByRole('row', { name: /15 Dec.*450,00 €.*2/ })).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /navy suit/i })).toHaveTextContent('600,00 €');
  });

  it('shows how customers pay as shares of the revenue', async () => {
    const split = {
      ...report,
      byPayment: [
        { method: 'COD', orders: 3, revenueCents: 48750 },
        { method: 'CARD_POS', orders: 1, revenueCents: 16250 },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(split)))),
    );
    render(<SalesReport />);

    expect(
      await screen.findByRole('img', { name: 'Cash on delivery 75%, Card on delivery 25%' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /card on delivery/i })).toHaveTextContent('162,50 €');
  });

  it('switches period and offers the CSV for the same dates', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(report))));
    vi.stubGlobal('fetch', fetch);
    render(<SalesReport />);
    await screen.findByRole('group', { name: /revenue/i });

    await userEvent.click(screen.getByRole('tab', { name: /90 days/i }));

    await waitFor(() => {
      const url = String((fetch.mock.calls.at(-1) as unknown[])[0]);
      expect(url).toMatch(/\/v1\/admin\/reports\/sales\?from=\d{4}-\d{2}-\d{2}&to=/);
    });
    const url = new URL(String((fetch.mock.calls.at(-1) as unknown[])[0]));
    const days =
      (Date.parse(url.searchParams.get('to')!) - Date.parse(url.searchParams.get('from')!)) /
        86_400_000 +
      1;
    expect(days).toBe(90);
    expect(screen.getByRole('link', { name: /download csv/i }).getAttribute('href')).toContain(
      `/v1/admin/reports/orders.csv?from=${url.searchParams.get('from')}`,
    );
  });

  it('tells staff without access that sales are for admins', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403 })),
      ),
    );
    render(<SalesReport />);

    expect(await screen.findByText(/only admins can see sales/i)).toBeInTheDocument();
  });
});
