import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Toaster } from './Toaster';
import { PromotionManager } from './PromotionManager';

const promo = (over = {}) => ({
  id: 'p1',
  code: 'WINTER20',
  description: 'Winter sale',
  type: 'PERCENT',
  value: 20,
  minSubtotalCents: 5000,
  maxRedemptions: 100,
  redemptionCount: 12,
  active: true,
  startsAt: null,
  endsAt: null,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
  version: 3,
  ...over,
});

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('PromotionManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists codes with their discount, minimum spend and uses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply([promo()])),
    );
    render(<PromotionManager />);

    const row = await screen.findByRole('row', { name: /WINTER20/ });
    expect(within(row).getByText('20%')).toBeInTheDocument();
    expect(within(row).getByText('50,00 €')).toBeInTheDocument();
    expect(within(row).getByText('12 / 100')).toBeInTheDocument();
  });

  it('creates a fixed-amount code from euros', async () => {
    const fetch = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? reply(promo({ id: 'p2', code: 'TENOFF', type: 'FIXED', value: 1000 }), 201)
        : reply([]),
    );
    vi.stubGlobal('fetch', fetch);
    render(<PromotionManager />);

    await userEvent.click(await screen.findByRole('button', { name: 'New code' }));
    await userEvent.type(await screen.findByLabelText(/^code$/i), 'tenoff');
    await userEvent.selectOptions(screen.getByLabelText(/type/i), 'FIXED');
    await userEvent.type(screen.getByLabelText(/amount off/i), '10');
    await userEvent.type(screen.getByLabelText(/max uses/i), '50');
    await userEvent.click(screen.getByRole('button', { name: /create code/i }));

    expect(await screen.findByRole('row', { name: /TENOFF/ })).toBeInTheDocument();
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(String(init!.body))).toEqual({
      code: 'TENOFF',
      type: 'FIXED',
      value: 1000,
      maxRedemptions: 50,
    });
  });

  it('pauses a code', async () => {
    const fetch = vi.fn((_url: string, init?: RequestInit) =>
      init?.method === 'PATCH' ? reply(promo({ active: false })) : reply([promo()]),
    );
    vi.stubGlobal('fetch', fetch);
    render(<PromotionManager />);

    const row = await screen.findByRole('row', { name: /WINTER20/ });
    await userEvent.click(within(row).getByRole('button', { name: /pause/i }));

    await waitFor(() =>
      expect(within(row).getByRole('button', { name: /resume/i })).toBeInTheDocument(),
    );
    const [url, init] = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(url).toContain('/v1/admin/promotions/p1');
    expect(JSON.parse(String(init!.body))).toEqual({ active: false, version: 3 });
  });

  it('reloads the list and says so when someone else changed the code first', async () => {
    let lists = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        if (init?.method === 'PATCH') return reply({ code: 'STALE_EDIT', message: 'x' }, 409);
        lists += 1;
        return reply([promo(lists > 1 ? { active: false, version: 4 } : {})]);
      }),
    );
    render(
      <>
        <PromotionManager />
        <Toaster />
      </>,
    );
    const row = await screen.findByRole('row', { name: /WINTER20/ });
    await userEvent.click(within(row).getByRole('button', { name: /pause/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/someone else changed this code/i);
    await waitFor(() =>
      expect(within(row).getByRole('button', { name: /resume/i })).toBeInTheDocument(),
    );
  });
});
