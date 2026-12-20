import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StoreSettingsForm } from './StoreSettingsForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const saved = {
  deliveryFeeCents: 200,
  freeDeliveryFromCents: 5000,
  loyaltyMinOrders: 3,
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
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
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
