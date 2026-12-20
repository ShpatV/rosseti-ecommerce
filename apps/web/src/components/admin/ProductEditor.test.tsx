import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductEditor } from './ProductEditor';

vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn(), push: vi.fn() }) }));

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const product = (over = {}) => ({
  id: 'p1',
  slug: 'navy-suit',
  name: 'Navy Suit',
  description: null,
  details: null,
  priceCents: 24900,
  status: 'ACTIVE',
  category: null,
  images: [],
  variants: [],
  totalStock: 0,
  createdAt: '2026-12-19T10:00:00.000Z',
  updatedAt: '2026-12-19T10:00:00.000Z',
  version: 5,
  ...over,
});

describe('ProductEditor saving', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('saves with the version it loaded', async () => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'PATCH'
        ? reply(product({ version: 6 }))
        : url.includes('categories')
          ? reply([])
          : reply(product()),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ProductEditor id="p1" />);
    await screen.findByDisplayValue('Navy Suit');
    await userEvent.click(screen.getByRole('button', { name: /^save/i }));

    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(init!.body))).toMatchObject({ name: 'Navy Suit', version: 5 });
  });

  it('warns instead of overwriting and can load the newer copy', async () => {
    let loads = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        if (init?.method === 'PATCH') return reply({ code: 'STALE_EDIT', message: 'x' }, 409);
        if (url.includes('categories')) return reply([]);
        loads += 1;
        return reply(product(loads > 1 ? { name: 'Navy Wool Suit', version: 6 } : {}));
      }),
    );
    render(<ProductEditor id="p1" />);
    await screen.findByDisplayValue('Navy Suit');
    await userEvent.click(screen.getByRole('button', { name: /^save/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Someone else saved this product while you were editing.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Load their version' }));
    expect(await screen.findByDisplayValue('Navy Wool Suit')).toBeInTheDocument();
  });
});
