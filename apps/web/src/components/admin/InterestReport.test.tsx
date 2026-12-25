import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { adminQueryClient } from '@/lib/admin-query';
import { busiestTime, heatLevel, periodColumns } from '@/lib/heat';
import { InterestReport } from './InterestReport';

const hours = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
hours[4]![20] = 5;
const report = {
  periods: [
    { from: '2026-12-14', to: '2026-12-14' },
    { from: '2026-12-15', to: '2026-12-15' },
  ],
  totalViews: 6,
  previousViews: 3,
  products: [{ id: 'p1', name: 'Navy Suit', views: [1, 5], total: 6 }],
  categories: [{ id: null, name: 'No category', views: [1, 5], total: 6 }],
  hours,
};

describe('InterestReport', () => {
  const fetchMock = vi.fn((_url: string) => Promise.resolve(new Response(JSON.stringify(report))));
  beforeEach(() => {
    adminQueryClient().clear();
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shows the heatmaps with every number in the table', async () => {
    render(<InterestReport />);
    const products = await screen.findByRole('table', { name: 'Views per product' });
    expect(within(products).getByRole('row', { name: /Navy Suit 1 5 6/ })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Views per category' })).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Views per weekday and hour' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Product views' })).toHaveTextContent('+100%');
    expect(screen.getByRole('group', { name: 'Busiest hour' })).toHaveTextContent('Friday, 20:00');

    await userEvent.hover(within(products).getByRole('cell', { name: '5' }));
    expect(screen.getByText('5 views')).toBeInTheDocument();
    expect(screen.getByText('Navy Suit, 15 Dec')).toBeInTheDocument();
  });

  it('switches the period', async () => {
    render(<InterestReport />);
    await screen.findByRole('table', { name: 'Views per product' });
    await userEvent.click(screen.getByRole('tab', { name: '7 days' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock.mock.calls[1]![0]).toMatch(/\/v1\/admin\/reports\/interest\?from=.+&to=/);
  });

  it('says so when there is nothing yet or loading fails', async () => {
    fetchMock.mockImplementationOnce(() =>
      Promise.resolve(
        new Response(JSON.stringify({ ...report, totalViews: 0, products: [], categories: [] })),
      ),
    );
    const empty = render(<InterestReport />);
    expect(await screen.findByText(/No views in this period yet/)).toBeInTheDocument();
    empty.unmount();
    adminQueryClient().clear();
    fetchMock.mockImplementationOnce(() => Promise.resolve(new Response('{}', { status: 403 })));
    render(<InterestReport />);
    expect(await screen.findByText(/Could not load/)).toBeInTheDocument();
  });
});

describe('heat helpers', () => {
  it('scales to the busiest cell and keeps any view visible', () => {
    expect([0, 1, 50, 100].map((v) => heatLevel(v, 100))).toEqual([0, 1, 3, 5]);
    expect(heatLevel(0, 0)).toBe(0);
  });
  it('names periods and the busiest hour', () => {
    expect(periodColumns([{ from: '2026-12-01', to: '2026-12-07' }])[0]).toEqual({
      short: '1 Dec',
      full: '1 Dec – 7 Dec',
    });
    expect(busiestTime([[0, 0]])).toBeNull();
  });
});
