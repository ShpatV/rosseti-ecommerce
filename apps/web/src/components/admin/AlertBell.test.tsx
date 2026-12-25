import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AlertBell } from './AlertBell';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const feed = (over = {}) => ({
  unread: 2,
  seenAt: null,
  orders: [
    {
      id: 'o2',
      number: 'RKS-10002',
      status: 'PENDING_PAYMENT',
      customerName: 'Besnik Gashi',
      totalCents: 24900,
      createdAt: new Date(Date.now() - 5 * 60_000).toISOString(),
      unread: true,
    },
    {
      id: 'o1',
      number: 'RKS-10001',
      status: 'CONFIRMED',
      customerName: 'Arta Krasniqi',
      totalCents: 4900,
      createdAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
      unread: false,
    },
  ],
  stock: {
    low: 1,
    out: 1,
    threshold: 3,
    items: [
      {
        variantId: 'v1',
        productId: 'p1',
        productName: 'Navy Wool Suit',
        size: '50',
        color: 'Navy',
        sku: 'NWS-50',
        stockQty: 0,
      },
      {
        variantId: 'v2',
        productId: 'p2',
        productName: 'White Shirt',
        size: 'M',
        color: 'White',
        sku: 'WS-M',
        stockQty: 2,
      },
    ],
  },
  loyalty: { suggested: 3 },
  payments: { failed: 2, stuck: 0 },
  ...over,
});

describe('AlertBell', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('shows how many orders are new on the bell', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(feed())),
    );
    render(<AlertBell />);
    expect(await screen.findByRole('button', { name: 'Notifications, 2 new' })).toBeInTheDocument();
  });

  it('opens a panel with new orders, stock and loyalty, and marks them seen', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      url.endsWith('/alerts/seen') && init?.method === 'POST'
        ? reply({ seenAt: new Date().toISOString() })
        : reply(feed()),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<AlertBell />);
    await userEvent.click(await screen.findByRole('button', { name: /Notifications, 2 new/ }));

    const panel = screen.getByRole('region', { name: 'Notifications' });
    const besnik = within(panel).getByRole('link', { name: /RKS-10002/ });
    expect(besnik).toHaveAttribute('href', '/admin/orders/o2');
    expect(besnik).toHaveTextContent('Besnik Gashi');
    expect(besnik).toHaveTextContent('249,00 €');
    expect(besnik).toHaveTextContent('New');
    expect(within(panel).getByRole('link', { name: /RKS-10001/ })).not.toHaveTextContent('New');

    expect(within(panel).getByText('1 sold out · 1 running low')).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /Navy Wool Suit/ })).toHaveAttribute(
      'href',
      '/admin/products/p1',
    );
    expect(
      within(panel).getByRole('link', { name: /3 customers are due a reward/ }),
    ).toHaveAttribute('href', '/admin/loyalty');

    expect(within(panel).getByRole('link', { name: /2 failed payments/ })).toHaveAttribute(
      'href',
      '/admin/orders?payment=FAILED',
    );
    expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/alerts/seen'))).toBe(true);
    // The badge clears; the items stay marked "New" while the panel is open.
    expect(screen.getByRole('button', { name: 'Notifications' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(besnik).toHaveTextContent('New');
  });

  it('closes with Escape and returns focus to the bell', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(feed({ unread: 0 }))),
    );
    render(<AlertBell />);
    const bell = await screen.findByRole('button', { name: 'Notifications' });
    await userEvent.click(bell);
    expect(screen.getByRole('region', { name: 'Notifications' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('region', { name: 'Notifications' })).not.toBeInTheDocument();
    expect(bell).toHaveFocus();
  });

  it('points at custom-made requests that wait for a price', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(feed({ unread: 0, custom: { waiting: 2 } }))),
    );
    render(<AlertBell />);
    await userEvent.click(screen.getByRole('button', { name: /Notifications/ }));
    expect(await screen.findByRole('link', { name: /2 requests to review/ })).toHaveAttribute(
      'href',
      '/admin/custom',
    );
  });

  it('says when everything is quiet', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        reply(
          feed({
            unread: 0,
            orders: [],
            stock: { low: 0, out: 0, threshold: 3, items: [] },
            loyalty: { suggested: 0 },
            payments: { failed: 0, stuck: 0 },
          }),
        ),
      ),
    );
    render(<AlertBell />);
    await userEvent.click(await screen.findByRole('button', { name: 'Notifications' }));
    expect(screen.getByText('All caught up. No orders yet, stock is fine.')).toBeInTheDocument();
  });

  it('shows an error with a retry when the feed fails', async () => {
    let fail = true;
    vi.stubGlobal(
      'fetch',
      vi.fn(() => (fail ? reply({ code: 'X', message: 'down' }, 500) : reply(feed()))),
    );
    render(<AlertBell />);
    const bell = await screen.findByRole('button', { name: 'Notifications' });
    await userEvent.click(bell);
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load notifications.');
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: /RKS-10002/ })).toBeInTheDocument();
  });

  it('checks again every minute', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const fetchMock = vi.fn(() => reply(feed({ unread: 0 })));
    vi.stubGlobal('fetch', fetchMock);
    render(<AlertBell />);
    await screen.findByRole('button', { name: 'Notifications' });
    fetchMock.mockImplementation(() => reply(feed({ unread: 4 })));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(await screen.findByRole('button', { name: 'Notifications, 4 new' })).toBeInTheDocument();
  });
});
