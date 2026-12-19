import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider, CART_STORAGE_KEY } from './CartProvider';
import { BagView } from './BagView';

const line = (over = {}) => ({
  variantId: 'v1',
  slug: 'navy-suit',
  name: 'Navy Suit',
  size: 'M',
  color: 'Navy',
  imageUrl: null,
  quantity: 1,
  unitPriceCents: 24900,
  available: true,
  lowStock: false,
  ...over,
});

const respond = (body: unknown) =>
  vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200 }));

function seed(quantity = 1) {
  localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({
      lines: [
        {
          variantId: 'v1',
          slug: 'navy-suit',
          name: 'Navy Suit',
          size: 'M',
          color: 'Navy',
          priceCents: 24900,
          quantity,
        },
      ],
      subtotalCents: 24900 * quantity,
    }),
  );
}

const renderBag = () =>
  render(
    <CartProvider>
      <BagView />
    </CartProvider>,
  );

describe('BagView', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('shows an empty state with a way back to the shop', async () => {
    vi.stubGlobal('fetch', respond({}));
    renderBag();

    expect(await screen.findByText(/your bag is empty/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue shopping/i })).toHaveAttribute(
      'href',
      '/shop',
    );
  });

  it('lists items with live totals including delivery', async () => {
    seed(1);
    vi.stubGlobal(
      'fetch',
      respond({
        lines: [line()],
        unavailable: [],
        subtotalCents: 24900,
        deliveryCents: 200,
        totalCents: 25100,
      }),
    );
    renderBag();

    const item = await screen.findByRole('listitem', { name: /navy suit/i });
    expect(within(item).getByText(/M · Navy/)).toBeInTheDocument();
    expect(await screen.findByText('251,00 €')).toBeInTheDocument();
    expect(screen.getByText('2,00 €')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /checkout/i })).toHaveAttribute('href', '/checkout');
  });

  it('changes quantity and removes items', async () => {
    seed(1);
    vi.stubGlobal(
      'fetch',
      respond({
        lines: [line()],
        unavailable: [],
        subtotalCents: 24900,
        deliveryCents: 0,
        totalCents: 24900,
      }),
    );
    renderBag();

    await userEvent.click(await screen.findByRole('button', { name: /increase quantity/i }));
    expect(screen.getByRole('status', { name: 'Quantity' })).toHaveTextContent('2');

    await userEvent.click(screen.getByRole('button', { name: /remove/i }));
    expect(await screen.findByText(/your bag is empty/i)).toBeInTheDocument();
  });

  it('warns about sold-out items and blocks checkout until they are removed', async () => {
    seed(1);
    vi.stubGlobal(
      'fetch',
      respond({
        lines: [line({ available: false })],
        unavailable: [],
        subtotalCents: 0,
        deliveryCents: 0,
        totalCents: 0,
      }),
    );
    renderBag();

    expect(await screen.findByText(/sold out/i)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: /checkout/i })).not.toBeInTheDocument(),
    );
  });
});
