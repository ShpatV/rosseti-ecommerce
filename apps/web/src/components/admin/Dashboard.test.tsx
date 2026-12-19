import { render, screen } from '@testing-library/react';
import { Dashboard } from './Dashboard';

describe('Dashboard', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('leads with what needs doing, linking to the right lists', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes('/operations')
            ? new Response(
                JSON.stringify({
                  toShip: 4,
                  shipped: 2,
                  ordersToday: 3,
                  lowStock: 5,
                  outOfStock: 1,
                }),
              )
            : new Response(JSON.stringify({ code: 'FORBIDDEN' }), { status: 403 }),
        ),
      ),
    );
    render(<Dashboard />);

    expect(await screen.findByRole('link', { name: /4.*to ship/i })).toHaveAttribute(
      'href',
      '/admin/orders',
    );
    expect(screen.getByRole('link', { name: /5.*low stock/i })).toHaveAttribute(
      'href',
      '/admin/inventory',
    );
    expect(screen.getByRole('link', { name: /1.*sold out/i })).toBeInTheDocument();
  });
});
