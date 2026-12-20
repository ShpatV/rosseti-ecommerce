import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoyaltyList } from './LoyaltyList';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const row = (over = {}) => ({
  phoneKey: '38344123456',
  name: 'Arta Krasniqi',
  phone: '+383 44 123 456',
  email: 'arta@example.com',
  customerId: null,
  orderCount: 4,
  spentCents: 62000,
  lastOrderAt: '2026-12-18T10:00:00.000Z',
  ordersSinceReward: 4,
  suggested: true,
  reward: null,
  ...over,
});

const page = (items: unknown[], over = {}) => ({
  items,
  total: items.length,
  suggestedCount: 1,
  minOrders: 3,
  page: 1,
  totalPages: 1,
  ...over,
});

describe('LoyaltyList', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists customers to reward with their orders and spend', async () => {
    const fetchMock = vi.fn((_url: string) => reply(page([row()])));
    vi.stubGlobal('fetch', fetchMock);
    render(<LoyaltyList />);

    const r = await screen.findByRole('row', { name: /Arta Krasniqi/ });
    expect(within(r).getByText('4')).toBeInTheDocument();
    expect(within(r).getByText('620,00 €')).toBeInTheDocument();
    expect(screen.getByText(/1 customer has bought 3 or more times/)).toBeInTheDocument();
    expect(String(fetchMock.mock.calls[0]![0])).toContain('filter=suggested');
  });

  it('switches to all repeat buyers and shows earlier rewards', async () => {
    const fetchMock = vi.fn((url: string) =>
      reply(
        url.includes('filter=all')
          ? page([
              row({
                suggested: false,
                ordersSinceReward: 1,
                reward: {
                  id: 'p1',
                  code: 'ROS-ABCDEFGH',
                  type: 'PERCENT',
                  value: 10,
                  createdAt: '2026-12-01T10:00:00.000Z',
                  endsAt: null,
                  redeemed: true,
                },
              }),
            ])
          : page([]),
      ),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<LoyaltyList />);

    await userEvent.click(await screen.findByRole('tab', { name: 'All repeat buyers' }));

    const r = await screen.findByRole('row', { name: /Arta Krasniqi/ });
    expect(within(r).getByText(/ROS-ABCDEFGH/)).toBeInTheDocument();
    expect(within(r).getByText(/used/i)).toBeInTheDocument();
  });

  it('creates a personal code and shows a message ready to send', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? reply(
            {
              id: 'p2',
              code: 'ROS-7KQ2MXPA',
              type: 'PERCENT',
              value: 15,
              endsAt: '2027-01-19T10:00:00.000Z',
              emailQueued: true,
              email: 'arta@example.com',
              message: 'Thank you for shopping with Rosseti, Arta. Code ROS-7KQ2MXPA',
            },
            201,
          )
        : // Rewarded customers drop off the "to reward" list after the reload.
          reply(page(fetchMock.mock.calls.some(([, i]) => i?.method === 'POST') ? [] : [row()])),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<LoyaltyList />);

    await userEvent.click(await screen.findByRole('button', { name: 'Reward Arta Krasniqi' }));
    const form = screen.getByRole('form', { name: 'Reward Arta Krasniqi' });
    await userEvent.clear(within(form).getByLabelText('Percent off (%)'));
    await userEvent.type(within(form).getByLabelText('Percent off (%)'), '15');
    expect(within(form).getByLabelText(/Email the code/)).toBeChecked();
    await userEvent.click(within(form).getByRole('button', { name: 'Create code' }));

    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      phoneKey: '38344123456',
      type: 'PERCENT',
      value: 15,
      validDays: 30,
      sendEmail: true,
    });
    const done = await screen.findByRole('status');
    expect(done).toHaveTextContent('ROS-7KQ2MXPA');
    expect(done).toHaveTextContent('Emailed to arta@example.com');
    expect(screen.getByLabelText('Message to send')).toHaveValue(
      'Thank you for shopping with Rosseti, Arta. Code ROS-7KQ2MXPA',
    );
    expect(await screen.findByText('Nobody to reward right now.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('ROS-7KQ2MXPA');
  });

  it('explains that only admins can give rewards', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: RequestInit) =>
        init?.method === 'POST'
          ? reply({ code: 'FORBIDDEN', message: 'Forbidden' }, 403)
          : reply(page([row({ email: null })])),
      ),
    );
    render(<LoyaltyList />);

    await userEvent.click(await screen.findByRole('button', { name: 'Reward Arta Krasniqi' }));
    const form = screen.getByRole('form', { name: 'Reward Arta Krasniqi' });
    expect(within(form).queryByLabelText(/Email the code/)).not.toBeInTheDocument();
    await userEvent.click(within(form).getByRole('button', { name: 'Create code' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only admins');
  });
});
