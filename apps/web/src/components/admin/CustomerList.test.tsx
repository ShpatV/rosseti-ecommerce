import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CustomerList } from './CustomerList';

const page = (items: unknown[], totalPages = 1) => ({
  items,
  total: items.length,
  page: 1,
  totalPages,
});
const arta = {
  id: 'c1',
  email: 'arta@example.com',
  name: 'Arta Krasniqi',
  phone: '+383 44 111 222',
  city: 'Prishtinë',
  createdAt: '2026-12-01T10:00:00.000Z',
  lastLoginAt: null,
  hasAccount: true,
  orderCount: 3,
  spentCents: 74700,
  lastOrderAt: '2026-12-18T10:00:00.000Z',
};

describe('CustomerList', () => {
  let fetch: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    fetch = vi.fn(() => Promise.resolve(new Response(JSON.stringify(page([arta])))));
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('lists customers with orders, spend and a link to the detail', async () => {
    render(<CustomerList />);

    const link = await screen.findByRole('link', { name: 'Arta Krasniqi' });
    expect(link).toHaveAttribute('href', '/admin/customers/c1');
    expect(screen.getByText('arta@example.com')).toBeInTheDocument();
    expect(screen.getByText('747,00 €')).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '3' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+383 44 111 222' })).toHaveAttribute(
      'href',
      'tel:+38344111222',
    );
  });

  it('searches and sorts through the API', async () => {
    render(<CustomerList />);
    await screen.findByText('Arta Krasniqi');

    await userEvent.type(screen.getByLabelText(/search/i), 'gashi');
    await userEvent.selectOptions(screen.getByLabelText(/sort/i), 'spend');

    await waitFor(() => {
      const url = String(fetch.mock.calls.at(-1)![0]);
      expect(url).toContain('q=gashi');
      expect(url).toContain('sort=spend');
    });
  });

  it('pages through long lists', async () => {
    fetch.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(page([arta], 3)))));
    render(<CustomerList />);
    await screen.findByText('Arta Krasniqi');
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /next/i }));

    await waitFor(() => expect(String(fetch.mock.calls.at(-1)![0])).toContain('page=2'));
  });

  it('says so when nobody matches', async () => {
    fetch.mockImplementation(() => Promise.resolve(new Response(JSON.stringify(page([])))));
    render(<CustomerList />);
    expect(await screen.findByText(/no customers/i)).toBeInTheDocument();
  });
});
