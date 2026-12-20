import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AlertSettingsForm } from './AlertSettingsForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('AlertSettingsForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('loads the alert settings and saves changes', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PUT'
        ? reply(JSON.parse(String(init.body)))
        : reply({ notifyEmail: null, newOrderEmail: true, stockDigest: true }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<AlertSettingsForm />);

    const email = await screen.findByLabelText('Send shop alerts to');
    expect(email).toHaveValue('');
    expect(screen.getByRole('checkbox', { name: /Email me every new order/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Morning stock email/ })).toBeChecked();

    await userEvent.type(email, 'owner@rosseti-ks.com');
    await userEvent.click(screen.getByRole('checkbox', { name: /Email me every new order/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save alerts' }));

    expect(await screen.findByRole('status')).toHaveTextContent('Saved.');
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(String(put[0])).toContain('/v1/admin/settings/alerts');
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      notifyEmail: 'owner@rosseti-ks.com',
      newOrderEmail: false,
      stockDigest: true,
    });
  });

  it('sends null for an empty address and shows API errors', async () => {
    const fetchMock = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PUT'
        ? reply({ code: 'FORBIDDEN', message: 'Forbidden' }, 403)
        : reply({ notifyEmail: 'old@rosseti-ks.com', newOrderEmail: true, stockDigest: false }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<AlertSettingsForm />);
    await userEvent.clear(await screen.findByLabelText('Send shop alerts to'));
    await userEvent.click(screen.getByRole('button', { name: 'Save alerts' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only admins can change alerts.');
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body)).notifyEmail).toBeNull();
  });
});
