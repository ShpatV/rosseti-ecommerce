import { render, screen } from '@testing-library/react';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { AccountOrders } from './AccountOrders';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

describe('AccountOrders', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the shopper’s orders with links in their language', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          new Response(
            JSON.stringify([
              {
                id: 'o1',
                orderNumber: 'RKS-10001',
                status: 'SHIPPED',
                paymentMethod: 'COD',
                totalCents: 24900,
                createdAt: '2026-12-19T10:00:00.000Z',
                itemCount: 1,
              },
            ]),
          ),
        ),
      ),
    );
    render(
      <I18nProvider locale="sq">
        <AccountOrders />
      </I18nProvider>,
    );

    expect(await screen.findByRole('link', { name: /RKS-10001/ })).toHaveAttribute(
      'href',
      '/sq/account/orders/o1',
    );
    expect(screen.getByText('249,00 €')).toBeInTheDocument();
    expect(screen.getByText(/në rrugë/i)).toBeInTheDocument();
  });

  it('sends signed-out shoppers to sign in', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ code: 'UNAUTHORIZED' }), { status: 401 })),
      ),
    );
    render(<AccountOrders />);

    await vi.waitFor(() => expect(push).toHaveBeenCalledWith('/login?next=%2Faccount%2Forders'));
  });
});
