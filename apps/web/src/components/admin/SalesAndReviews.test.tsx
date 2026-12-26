import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { adminQueryClient } from '@/lib/admin-query';
import { CategorySale } from './CategorySale';
import { Toaster } from './Toaster';
import { ReviewList } from './ReviewList';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
  adminQueryClient().clear();
});

describe('CategorySale', () => {
  const openSale = async () => {
    render(
      <>
        <CategorySale />
        <Toaster />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Sale on many products' }));
  };
  const stub = (status = 200) => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      init?.method
        ? reply(status === 200 ? { count: 4 } : { code: 'FORBIDDEN', message: 'x' }, status)
        : url.includes('categories')
          ? reply([{ id: 'c1', name: 'Suits', slug: 'suits', parentId: null }])
          : reply({ items: [], total: 0, page: 1, totalPages: 0 }),
    );
    vi.stubGlobal('fetch', fetch);
    return (method: string) => fetch.mock.calls.find(([, i]) => i?.method === method);
  };

  it('puts a category on sale', async () => {
    const call = stub();
    await openSale();
    await screen.findByRole('option', { name: 'Suits' });
    await userEvent.selectOptions(screen.getByLabelText('Products'), 'c1');
    await userEvent.click(screen.getByRole('button', { name: 'Start sale' }));
    expect(await screen.findByText('−20% set on 4 products in Suits.')).toBeInTheDocument();
    expect(JSON.parse(String(call('POST')![1]!.body))).toEqual({
      percent: 20,
      categoryId: 'c1',
      startsAt: null,
      endsAt: null,
    });
  });

  it('ends a sale only after a second click', async () => {
    const call = stub();
    await openSale();
    await userEvent.click(screen.getByRole('button', { name: 'End sale' }));
    expect(call('DELETE')).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, back to regular prices' }));
    expect(await screen.findByText(/^Sale ended on 4 products/)).toBeInTheDocument();
    expect(call('DELETE')).toBeDefined();
  });

  it('explains that only admins can', async () => {
    stub(403);
    await openSale();
    await userEvent.click(screen.getByRole('button', { name: 'Start sale' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Only admins');
  });
});

describe('ReviewList', () => {
  it('lists waiting reviews and approves one', async () => {
    let approved = false;
    const fetch = vi.fn((_url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        approved = true;
        return reply({});
      }
      const review = {
        id: 'r1',
        rating: 5,
        body: 'Fits perfectly.',
        authorName: 'Arta',
        status: 'PENDING',
        createdAt: '2026-12-20T10:00:00.000Z',
        product: { id: 'p1', name: 'Navy Suit' },
      };
      return reply({
        items: approved ? [] : [review],
        total: approved ? 0 : 1,
        page: 1,
        totalPages: 1,
        counts: { PENDING: approved ? 0 : 1, APPROVED: approved ? 1 : 0, HIDDEN: 0 },
      });
    });
    vi.stubGlobal('fetch', fetch);
    render(<ReviewList />);
    expect(await screen.findByText('Fits perfectly.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show in the shop' }));
    expect(await screen.findByText('No reviews are waiting.')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Shown (1)' })).toBeInTheDocument();
    const patch = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(patch[1]!.body))).toEqual({ status: 'APPROVED' });
  });
});
