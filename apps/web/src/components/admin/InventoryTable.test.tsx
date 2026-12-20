import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { InventoryTable } from './InventoryTable';

const list = {
  items: [
    {
      id: 'v1',
      sku: 'RKS-NWS-M',
      size: 'M',
      color: 'Navy',
      stockQty: 2,
      productId: 'p1',
      productName: 'Navy Wool Suit',
      productStatus: 'ACTIVE',
      waiting: 0,
    },
    {
      id: 'v2',
      sku: 'RKS-NWS-L',
      size: 'L',
      color: 'Navy',
      stockQty: 0,
      productId: 'p1',
      productName: 'Navy Wool Suit',
      productStatus: 'ACTIVE',
      waiting: 4,
    },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
  counts: { all: 10, low: 1, out: 3, wanted: 1 },
};

describe('InventoryTable', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows stock with low and sold-out tabs', async () => {
    const fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(list))));
    vi.stubGlobal('fetch', fetch);
    render(<InventoryTable />);

    const row = await screen.findByRole('row', { name: /RKS-NWS-M/ });
    expect(within(row).getByText('2')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'Navy Wool Suit' })).toHaveAttribute(
      'href',
      '/admin/products/p1',
    );

    await userEvent.click(screen.getByRole('tab', { name: /sold out \(3\)/i }));
    await waitFor(() =>
      expect(String((fetch.mock.calls.at(-1) as unknown[])[0])).toContain('filter=out'),
    );
  });

  it('adds stock from the row and shows the new level', async () => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            init?.method === 'POST'
              ? { id: 'v1', sku: 'RKS-NWS-M', size: 'M', color: 'Navy', stockQty: 12 }
              : list,
          ),
        ),
      ),
    );
    vi.stubGlobal('fetch', fetch);
    render(<InventoryTable />);

    const row = await screen.findByRole('row', { name: /RKS-NWS-M/ });
    await userEvent.type(within(row).getByLabelText(/change/i), '10');
    await userEvent.click(within(row).getByRole('button', { name: /apply/i }));

    expect(await within(row).findByText('12')).toBeInTheDocument();
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(url).toContain('/v1/admin/variants/v1/stock-adjustments');
    expect(JSON.parse(String(init!.body))).toEqual({ delta: 10, reason: 'Restock' });
  });

  it('shows how many customers wait for a size and filters to those sizes', async () => {
    const fetch = vi.fn((_u: string) => Promise.resolve(new Response(JSON.stringify(list))));
    vi.stubGlobal('fetch', fetch);
    render(<InventoryTable />);
    const row = await screen.findByRole('row', { name: /RKS-NWS-L/ });
    expect(within(row).getByText('4 waiting')).toBeInTheDocument();
    expect(
      within(screen.getByRole('row', { name: /RKS-NWS-M/ })).queryByText(/waiting/),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: /customers waiting \(1\)/i }));
    await waitFor(() => expect(String(fetch.mock.calls.at(-1)![0])).toContain('filter=wanted'));
  });
});
