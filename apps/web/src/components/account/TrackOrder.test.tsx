import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { TrackOrder } from './TrackOrder';

let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => search,
}));

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const shipped = {
  orderNumber: 'RKS-10001',
  status: 'SHIPPED',
  paymentStatus: 'AWAITING',
  paymentMethod: 'COD',
  subtotalCents: 5000,
  discountCents: 0,
  deliveryCents: 300,
  totalCents: 5300,
  shippingCity: 'Prishtina',
  createdAt: '2026-12-18T10:00:00Z',
  updatedAt: '2026-12-19T10:00:00Z',
  items: [
    { productName: 'Navy suit', size: '50', color: 'Navy', quantity: 1, unitPriceCents: 5000 },
  ],
};

describe('TrackOrder', () => {
  beforeEach(() => {
    search = new URLSearchParams();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('looks the order up and shows where it is', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) => reply(shipped));
    vi.stubGlobal('fetch', fetchMock);
    render(<TrackOrder />);

    await userEvent.type(screen.getByLabelText('Order number'), 'RKS-10001');
    await userEvent.type(screen.getByLabelText('Phone or email'), '044 123 456');
    await userEvent.click(screen.getByRole('button', { name: 'Track order' }));

    expect(await screen.findByRole('heading', { name: 'RKS-10001' })).toBeInTheDocument();
    const steps = screen.getByRole('list', { name: 'Order progress' });
    expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent('On the way');
    expect(screen.getByText('Delivering to Prishtina')).toBeInTheDocument();
    expect(screen.getByText('Navy suit')).toBeInTheDocument();
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/orders/track');
    expect(JSON.parse(String(init!.body))).toEqual({
      orderNumber: 'RKS-10001',
      contact: '044 123 456',
    });

    await userEvent.click(screen.getByRole('button', { name: 'Track another order' }));
    expect(screen.getByLabelText('Order number')).toHaveValue('');
  });

  it('names products in Albanian on the Albanian site', async () => {
    const items = [{ ...shipped.items[0]!, productNameSq: 'Kostum blu marine' }];
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ ...shipped, items })),
    );
    search = new URLSearchParams('order=RKS-10001');
    render(
      <I18nProvider locale="sq">
        <TrackOrder />
      </I18nProvider>,
    );
    await userEvent.type(document.getElementById('track-contact')!, '044 123 456{Enter}');
    expect(await screen.findByText('Kostum blu marine')).toBeInTheDocument();
    expect(screen.queryByText('Navy suit')).not.toBeInTheDocument();
  });

  it('prefills the number from the link in the confirmation email', () => {
    search = new URLSearchParams('order=RKS-10007');
    render(<TrackOrder />);
    expect(screen.getByLabelText('Order number')).toHaveValue('RKS-10007');
  });

  it('says plainly when nothing matches, and explains rate limits in Albanian', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce(() => reply({ code: 'NOT_FOUND' }, 404))
        .mockImplementationOnce(() => reply({ code: 'RATE_LIMITED' }, 429)),
    );
    render(
      <I18nProvider locale="sq">
        <TrackOrder />
      </I18nProvider>,
    );
    await userEvent.type(screen.getByLabelText('Numri i porosisë'), '10001');
    await userEvent.type(screen.getByLabelText('Telefoni ose email-i'), 'arta@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Gjurmo porosinë' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Nuk gjetëm porosi');
    await userEvent.click(screen.getByRole('button', { name: 'Gjurmo porosinë' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Shumë përpjekje');
  });

  it('says what is missing under the field and takes the shopper there', async () => {
    render(<TrackOrder />);
    await userEvent.type(screen.getByLabelText('Order number'), 'RKS-10001');
    await userEvent.click(screen.getByRole('button', { name: 'Track order' }));
    const contact = screen.getByLabelText('Phone or email');
    expect(contact).toHaveAccessibleDescription('Enter the phone or email from your order.');
    expect(contact).toHaveFocus();
  });

  it('shows a cancelled order without a progress bar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ ...shipped, status: 'CANCELLED', paymentStatus: 'CANCELLED' })),
    );
    render(<TrackOrder />);
    await userEvent.type(screen.getByLabelText('Order number'), 'RKS-10001');
    await userEvent.type(screen.getByLabelText('Phone or email'), '044123456');
    await userEvent.click(screen.getByRole('button', { name: 'Track order' }));
    expect(await screen.findByText(/This order was cancelled/)).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Order progress' })).toBeNull();
  });
});
