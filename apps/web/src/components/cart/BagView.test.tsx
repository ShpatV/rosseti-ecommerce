import { en } from '@/i18n/dictionaries/en';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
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

  it('shows the Albanian name on the Albanian site and the English one elsewhere', async () => {
    seed(1);
    const bag = {
      lines: [line({ nameSq: 'Kostum blu' })],
      unavailable: [],
      subtotalCents: 24900,
      deliveryCents: 0,
      totalCents: 24900,
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response(JSON.stringify(bag)))),
    );
    const { unmount } = render(
      <I18nProvider locale="sq">
        <CartProvider>
          <BagView />
        </CartProvider>
      </I18nProvider>,
    );
    expect(await screen.findByRole('heading', { name: 'Kostum blu' })).toBeInTheDocument();
    expect(screen.queryByText('Navy Suit')).not.toBeInTheDocument();
    unmount();

    renderBag();
    expect(await screen.findByRole('heading', { name: 'Navy Suit' })).toBeInTheDocument();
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

  it('says how much more to add for free delivery', async () => {
    seed(1);
    vi.stubGlobal(
      'fetch',
      respond({
        lines: [line()],
        unavailable: [],
        subtotalCents: 24900,
        discountCents: 0,
        deliveryCents: 200,
        totalCents: 25100,
        freeDeliveryFromCents: 30000,
      }),
    );
    renderBag();

    expect(await screen.findByText('Add 51,00 € more for free delivery.')).toBeInTheDocument();
  });

  it('shows no free-delivery hint once delivery is free', async () => {
    seed(2);
    vi.stubGlobal(
      'fetch',
      respond({
        lines: [line({ quantity: 2 })],
        unavailable: [],
        subtotalCents: 49800,
        discountCents: 0,
        deliveryCents: 0,
        totalCents: 49800,
        freeDeliveryFromCents: 30000,
      }),
    );
    renderBag();

    expect(await screen.findByText('Free')).toBeInTheDocument();
    expect(screen.queryByText(/for free delivery/)).not.toBeInTheDocument();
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

describe('BagView discount codes', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  const base = {
    lines: [line()],
    unavailable: [],
    subtotalCents: 24900,
    deliveryCents: 0,
  };

  it('applies a code, shows the discount and remembers it', async () => {
    seed(1);
    const fetch = vi.fn((_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? '{}'));
      return Promise.resolve(
        new Response(
          JSON.stringify(
            body.code
              ? {
                  ...base,
                  discountCents: 4980,
                  totalCents: 19920,
                  promotion: { code: 'WINTER20', type: 'PERCENT', value: 20, description: null },
                  promotionError: null,
                }
              : {
                  ...base,
                  discountCents: 0,
                  totalCents: 24900,
                  promotion: null,
                  promotionError: null,
                },
          ),
        ),
      );
    });
    vi.stubGlobal('fetch', fetch);
    renderBag();

    await userEvent.type(await screen.findByLabelText(/discount code/i), 'winter20');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));

    expect(await screen.findByText(/WINTER20 applied/i)).toBeInTheDocument();
    expect(screen.getByText('−49,80 €')).toBeInTheDocument();
    expect(screen.getByText('199,20 €')).toBeInTheDocument();
    expect(JSON.parse(String(fetch.mock.calls.at(-1)?.[1]?.body)).code).toBe('WINTER20');
    expect(localStorage.getItem('rks_promo_v1')).toBe('WINTER20');

    await userEvent.click(screen.getByRole('button', { name: /remove code/i }));
    await waitFor(() => expect(screen.queryByText(/WINTER20 applied/i)).not.toBeInTheDocument());
  });

  it('says why a code does not work', async () => {
    seed(1);
    vi.stubGlobal(
      'fetch',
      respond({
        ...base,
        discountCents: 0,
        totalCents: 24900,
        promotion: null,
        promotionError: 'EXPIRED',
      }),
    );
    renderBag();

    await userEvent.type(await screen.findByLabelText(/discount code/i), 'old');
    await userEvent.click(screen.getByRole('button', { name: /^apply$/i }));

    expect(await screen.findByText(/this code has expired/i)).toBeInTheDocument();
    // Correcting the code takes it, and the message, away.
    await userEvent.type(screen.getByLabelText('Discount code'), 'X');
    expect(screen.queryByText(en.promo.EXPIRED)).not.toBeInTheDocument();
    expect(localStorage.getItem('rks_promo_v1')).toBeNull();
  });
});
