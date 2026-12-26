import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CartProvider, CART_STORAGE_KEY } from '@/components/cart/CartProvider';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { CheckoutForm } from './CheckoutForm';
import { LAST_ORDER_KEY } from '@/lib/checkout';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const quote = {
  lines: [
    {
      variantId: '7f1c3a52-6a3a-4c3e-9d1a-0b1b2c3d4e5f',
      slug: 'navy-suit',
      name: 'Navy Suit',
      size: 'M',
      color: 'Navy',
      imageUrl: null,
      quantity: 2,
      unitPriceCents: 10000,
      available: true,
      lowStock: false,
    },
  ],
  unavailable: [],
  subtotalCents: 20000,
  deliveryCents: 0,
  totalCents: 20000,
};

const order = {
  id: 'o1',
  orderNumber: 'RKS-10001',
  status: 'CONFIRMED',
  paymentMethod: 'COD',
  subtotalCents: 20000,
  discountCents: 0,
  deliveryCents: 0,
  totalCents: 20000,
};

const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

function seed() {
  localStorage.setItem(
    CART_STORAGE_KEY,
    JSON.stringify({
      lines: [
        {
          variantId: quote.lines[0]!.variantId,
          name: 'Navy Suit',
          size: 'M',
          color: 'Navy',
          priceCents: 10000,
          quantity: 2,
        },
      ],
      subtotalCents: 20000,
    }),
  );
}

async function fillForm() {
  await userEvent.type(screen.getByLabelText(/full name/i), 'Arta Krasniqi');
  await userEvent.type(screen.getByLabelText(/phone/i), '+383 44 123 456');
  await userEvent.type(screen.getByLabelText(/address/i), 'Rr. Nëna Terezë 10');
  await userEvent.type(screen.getByLabelText(/city/i), 'Prishtinë');
}

const renderForm = () =>
  render(
    <CartProvider>
      <CheckoutForm />
    </CartProvider>,
  );

describe('CheckoutForm', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    push.mockReset();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows what is wrong instead of submitting an incomplete form', async () => {
    seed();
    const fetch = vi.fn((url: string, _init?: RequestInit) =>
      url.endsWith('/quote') ? json(quote) : json(order),
    );
    vi.stubGlobal('fetch', fetch);
    renderForm();

    await userEvent.click(await screen.findByRole('button', { name: /place order/i }));

    expect(screen.getByLabelText(/full name/i)).toHaveAccessibleDescription(/required/i);
    expect(fetch.mock.calls.filter(([u]) => String(u).endsWith('/orders'))).toHaveLength(0);
  });

  it('lists the Albanian names on the Albanian site', async () => {
    seed();
    const sq = { ...quote, lines: [{ ...quote.lines[0]!, nameSq: 'Kostum blu' }] };
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string) => json(sq)),
    );
    render(
      <I18nProvider locale="sq">
        <CartProvider>
          <CheckoutForm />
        </CartProvider>
      </I18nProvider>,
    );
    expect(await screen.findByText(/Kostum blu/)).toBeInTheDocument();
    expect(screen.queryByText(/Navy Suit/)).not.toBeInTheDocument();
  });

  it('places a cash-on-delivery order, empties the bag and shows the confirmation', async () => {
    seed();
    const fetch = vi.fn((url: string, _init?: RequestInit) =>
      url.endsWith('/quote') ? json(quote) : json(order, 201),
    );
    vi.stubGlobal('fetch', fetch);
    renderForm();

    expect(await screen.findByText('200,00 €', { selector: 'strong' })).toBeInTheDocument();
    await fillForm();
    await userEvent.click(screen.getByRole('radio', { name: /card on delivery/i }));
    await userEvent.click(screen.getByRole('radio', { name: /cash on delivery/i }));
    await userEvent.click(screen.getByRole('button', { name: /place order/i }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/checkout/confirmation'));
    const [, init] = fetch.mock.calls.find(([u]) => String(u).endsWith('/orders'))!;
    const body = JSON.parse(String((init as RequestInit).body));
    expect(body).toMatchObject({
      paymentMethod: 'COD',
      locale: 'en',
      items: [{ variantId: quote.lines[0]!.variantId, quantity: 2 }],
      customer: { name: 'Arta Krasniqi', phone: '+383 44 123 456', city: 'Prishtinë' },
    });
    expect(body.idempotencyKey).toMatch(/^[0-9a-f-]{36}$/);
    expect(body.customer.email).toBeUndefined();
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).lines).toEqual([]);
    expect(JSON.parse(sessionStorage.getItem(LAST_ORDER_KEY)!).orderNumber).toBe('RKS-10001');
  });

  it('prefills the delivery details of a signed-in shopper without overwriting typing', async () => {
    seed();
    const profile = {
      id: 'c1',
      email: 'arta@example.com',
      name: 'Arta Krasniqi',
      phone: '+383 44 123 456',
      address: 'Rr. Nëna Terezë 10',
      city: 'Prishtinë',
    };
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.endsWith('/quote')
          ? json(quote)
          : url.endsWith('/auth/session')
            ? json({ customer: profile })
            : json(order, 201),
      ),
    );
    renderForm();

    expect(await screen.findByDisplayValue('Arta Krasniqi')).toBeInTheDocument();
    expect(screen.getByLabelText(/phone/i)).toHaveValue('+383 44 123 456');
    expect(screen.getByLabelText(/city/i)).toHaveValue('Prishtinë');
    expect(screen.getByLabelText(/email/i)).toHaveValue('arta@example.com');
    expect(screen.queryByRole('link', { name: /sign in/i })).not.toBeInTheDocument();
  });

  it('offers guests a sign-in link that returns to checkout', async () => {
    seed();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        url.endsWith('/quote')
          ? json(quote)
          : url.endsWith('/auth/session')
            ? json({ customer: null })
            : json(order, 201),
      ),
    );
    renderForm();

    expect(await screen.findByRole('link', { name: /sign in/i })).toHaveAttribute(
      'href',
      '/login?next=%2Fcheckout',
    );
    expect(screen.getByLabelText(/full name/i)).toHaveValue('');
  });

  it('explains a sold-out item and keeps the same key for a retry', async () => {
    seed();
    let attempts = 0;
    const fetch = vi.fn((url: string, _init?: RequestInit) => {
      if (url.endsWith('/quote')) return json(quote);
      if (url.endsWith('/auth/session')) return json({ customer: null });
      if (url.endsWith('/settings/checkout')) return json({ paymentMethods: ['COD', 'CARD_POS'] });
      attempts += 1;
      return attempts === 1 ? Promise.reject(new TypeError('network')) : json(order, 201);
    });
    vi.stubGlobal('fetch', fetch);
    renderForm();
    await screen.findByText('200,00 €', { selector: 'strong' });
    await fillForm();

    await userEvent.click(screen.getByRole('button', { name: /place order/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/connection/i);
    await userEvent.click(screen.getByRole('button', { name: /place order/i }));

    await waitFor(() => expect(push).toHaveBeenCalled());
    const keys = fetch.mock.calls
      .filter(([u]) => String(u).endsWith('/orders'))
      .map(([, init]) => JSON.parse(String((init as RequestInit).body)).idempotencyKey);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
  });

  it('tells the shopper which item sold out', async () => {
    seed();
    vi.stubGlobal('fetch', (url: string) =>
      url.endsWith('/quote')
        ? json(quote)
        : json(
            {
              code: 'OUT_OF_STOCK',
              message: 'sold out',
              variantId: quote.lines[0]!.variantId,
            },
            409,
          ),
    );
    renderForm();
    await screen.findByText('200,00 €', { selector: 'strong' });
    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/navy suit.*sold out/i);
    expect(screen.getByRole('link', { name: /back to your bag/i })).toHaveAttribute(
      'href',
      '/cart',
    );
  });

  it('sends the applied code and explains when it stopped working', async () => {
    seed();
    localStorage.setItem('rks_promo_v1', 'FIRST3');
    const fetch = vi.fn((url: string, _init?: RequestInit) =>
      url.endsWith('/quote')
        ? json({
            ...quote,
            discountCents: 2000,
            totalCents: 18000,
            promotion: { code: 'FIRST3', type: 'PERCENT', value: 10, description: null },
            promotionError: null,
          })
        : json({ code: 'PROMOTION_INVALID', message: 'x', reason: 'USED_UP' }, 422),
    );
    vi.stubGlobal('fetch', fetch);
    renderForm();
    expect(await screen.findByText('180,00 €', { selector: 'strong' })).toBeInTheDocument();
    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/fully used/i);
    const [, init] = fetch.mock.calls.find(([u]) => String(u).endsWith('/orders'))!;
    expect(JSON.parse(String(init!.body)).code).toBe('FIRST3');
  });

  it('offers only the payment methods the shop has switched on', async () => {
    seed();
    const fetch = vi.fn((url: string, _init?: RequestInit) =>
      url.endsWith('/quote')
        ? json(quote)
        : url.endsWith('/settings/checkout')
          ? json({ feeCents: 0, freeFromCents: 0, paymentMethods: ['CARD_POS'] })
          : json(order, 201),
    );
    vi.stubGlobal('fetch', fetch);
    renderForm();

    expect(await screen.findByRole('radio', { name: /card on delivery/i })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /cash on delivery/i })).not.toBeInTheDocument();
  });

  it('explains when a payment method was switched off meanwhile', async () => {
    seed();
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, _init?: RequestInit) =>
        url.endsWith('/quote')
          ? json(quote)
          : url.endsWith('/orders')
            ? json({ code: 'PAYMENT_METHOD_UNAVAILABLE', message: 'x' }, 422)
            : json({}),
      ),
    );
    renderForm();
    expect(await screen.findByText('200,00 €', { selector: 'strong' })).toBeInTheDocument();
    await fillForm();
    await userEvent.click(screen.getByRole('button', { name: /place order/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not available right now/i);
  });
});
