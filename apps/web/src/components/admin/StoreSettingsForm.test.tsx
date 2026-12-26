import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StoreSettingsForm } from './StoreSettingsForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const saved = {
  deliveryFeeCents: 200,
  freeDeliveryFromCents: 5000,
  loyaltyMinOrders: 3,
  lowStockThreshold: 3,
  codEnabled: true,
  cardOnDeliveryEnabled: true,
  deliveryDaysMin: null,
  deliveryDaysMax: null,
  updatedAt: null,
};

describe('StoreSettingsForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shows the current delivery fee and threshold in euros', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(saved)),
    );
    render(<StoreSettingsForm />);

    expect(await screen.findByLabelText('Delivery fee (€)')).toHaveValue('2,00');
    expect(screen.getByLabelText(/Free delivery from/)).toHaveValue('50,00');
  });

  it('saves new values as cents', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PUT'
        ? reply({
            deliveryFeeCents: 350,
            freeDeliveryFromCents: 0,
            updatedAt: '2026-12-20T09:00:00Z',
          })
        : reply(saved),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    const fee = await screen.findByLabelText('Delivery fee (€)');

    await userEvent.clear(fee);
    await userEvent.type(fee, '3,50');
    await userEvent.clear(screen.getByLabelText(/Free delivery from/));
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put![1]!.body))).toEqual({
      deliveryFeeCents: 350,
      freeDeliveryFromCents: 0,
      loyaltyMinOrders: 3,
      lowStockThreshold: 3,
      codEnabled: true,
      cardOnDeliveryEnabled: true,
      deliveryDaysMin: null,
      deliveryDaysMax: null,
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
  });

  it('saves how many days delivery takes, and wants both ends', async () => {
    const fetchMock = vi.fn((_url: string, _init?: RequestInit) => reply(saved));
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    await userEvent.type(await screen.findByLabelText(/Delivery takes, from/), '1');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('delivery days');
    await userEvent.type(screen.getByLabelText('To (working days)'), '3');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put![1]!.body))).toMatchObject({
      deliveryDaysMin: 1,
      deliveryDaysMax: 3,
    });
  });

  it('sets after how many orders a customer is suggested for a reward', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? reply({ ...saved, loyaltyMinOrders: 5 }) : reply(saved),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    const field = await screen.findByLabelText('Suggest a reward after (orders)');
    expect(field).toHaveValue('3');

    await userEvent.clear(field);
    await userEvent.type(field, '5');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put![1]!.body)).loyaltyMinOrders).toBe(5);
  });

  it('switches a payment method off and changes the low-stock level', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PUT' ? reply({ ...saved, ...JSON.parse(String(init.body)) }) : reply(saved),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    await userEvent.click(await screen.findByLabelText('Card on delivery'));
    await userEvent.clear(screen.getByLabelText('Low-stock level (units)'));
    await userEvent.type(screen.getByLabelText('Low-stock level (units)'), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT');
    expect(JSON.parse(String(put![1]!.body))).toEqual(
      expect.objectContaining({
        cardOnDeliveryEnabled: false,
        codEnabled: true,
        lowStockThreshold: 5,
      }),
    );
  });

  it('keeps at least one payment method on', async () => {
    const fetchMock = vi.fn(() => reply(saved));
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    await userEvent.click(await screen.findByLabelText('Card on delivery'));
    await userEvent.click(screen.getByLabelText('Cash on delivery'));
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('at least one payment method');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an amount that is not in euros without calling the API', async () => {
    const fetchMock = vi.fn(() => reply(saved));
    vi.stubGlobal('fetch', fetchMock);
    render(<StoreSettingsForm />);
    const fee = await screen.findByLabelText('Delivery fee (€)');

    await userEvent.clear(fee);
    await userEvent.type(fee, 'two');
    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Enter the delivery fee in €');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('explains that only admins can change prices', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) =>
        init?.method === 'PUT'
          ? reply({ code: 'FORBIDDEN', message: 'Forbidden' }, 403)
          : reply(saved),
      ),
    );
    render(<StoreSettingsForm />);
    await screen.findByLabelText('Delivery fee (€)');

    await userEvent.click(screen.getByRole('button', { name: 'Save settings' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only admins can change');
  });
});
