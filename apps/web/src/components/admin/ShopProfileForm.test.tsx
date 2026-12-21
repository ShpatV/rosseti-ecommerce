import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ShopProfileForm } from './ShopProfileForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('ShopProfileForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('starts from the shop name when nothing is saved, and saves trimmed details', async () => {
    const fetchMock = vi.fn((_u: string, init?: RequestInit) =>
      init?.method === 'PUT' ? reply(JSON.parse(String(init.body))) : reply(null),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<ShopProfileForm />);

    expect(await screen.findByLabelText('Shop name')).toHaveValue('Rosseti');
    await userEvent.type(screen.getByLabelText('Phone'), '+383 49 000 000');
    await userEvent.type(screen.getByLabelText(/Opening hours/), '10:00 – 22:00');
    await userEvent.type(screen.getByLabelText(/VAT number/), ' 330000000 ');
    await userEvent.type(
      screen.getByLabelText('Instagram'),
      'https://www.instagram.com/rosseti.ks/',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save shop details' }));

    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      name: 'Rosseti',
      phone: '+383 49 000 000',
      hours: '10:00 – 22:00',
      vatNumber: '330000000',
      instagram: 'https://www.instagram.com/rosseti.ks/',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
  });

  it('shows what the API rejected', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: RequestInit) =>
        init?.method === 'PUT'
          ? reply({ code: 'VALIDATION_ERROR', message: 'website: Invalid URL' }, 400)
          : reply({ name: 'Rosseti', website: 'https://rosseti-ks.com' }),
      ),
    );
    render(<ShopProfileForm />);
    expect(await screen.findByLabelText('Website')).toHaveValue('https://rosseti-ks.com');

    await userEvent.click(screen.getByRole('button', { name: 'Save shop details' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid URL');
  });
});
