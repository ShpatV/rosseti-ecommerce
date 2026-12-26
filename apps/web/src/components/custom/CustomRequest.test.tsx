import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CustomRequestView } from '@/lib/custom-made';
import { CustomRequest } from './CustomRequest';

let query = '';
vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams(query) }));

const priced: CustomRequestView = {
  requestNumber: 'RKM-1001',
  status: 'PRICED',
  garment: 'JACKET',
  quantity: 1,
  design: {
    fabric: {
      id: 'navy',
      nameEn: 'Navy wool',
      nameSq: 'Lesh blu',
      color: '#1f2a44',
      pattern: 'plain',
    },
    styles: { lapel: 'peak' },
    initials: 'AK',
    logo: { place: 'chest', size: 'small' },
  },
  measureMethod: 'SHOP',
  visitOn: '2026-12-29T00:00:00.000Z',
  visitTime: 'morning',
  wantedBy: null,
  estimateCents: 25000,
  priceCents: 27500,
  depositCents: 13750,
  depositPaid: false,
  shopMessage: 'We suggest a lighter lining.',
  fileCount: 1,
  createdAt: '2026-12-20T10:00:00.000Z',
};
const json = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const fetch = vi.fn((_url: string, _init?: RequestInit) => json(priced));

beforeEach(() => {
  query = '';
  fetch.mockReset().mockImplementation(() => json(priced));
  vi.stubGlobal('fetch', fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe('CustomRequest', () => {
  it('shows the price, the message and the design, and accepts the price shown', async () => {
    render(<CustomRequest accessKey="key1" />);
    expect(await screen.findByText('RKM-1001')).toBeInTheDocument();
    expect(screen.getByText('We suggest a lighter lining.')).toBeInTheDocument();
    expect(screen.getByText('137,50 €')).toBeInTheDocument();
    expect(screen.getByText('Lapel: Peak')).toBeInTheDocument();
    fetch.mockImplementationOnce(() => json({ ...priced, status: 'ACCEPTED' }));
    await userEvent.click(screen.getByRole('button', { name: 'Accept 275,00 €' }));
    const [url, init] = fetch.mock.calls[1]!;
    expect(url).toMatch(/\/v1\/custom-made\/requests\/key1\/accept$/);
    expect(JSON.parse(init!.body as string)).toEqual({ priceCents: 27500 });
    expect(await screen.findByText(/Price accepted/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Accept/ })).not.toBeInTheDocument();
  });

  it('shows the new price when it changed in the meantime', async () => {
    render(<CustomRequest accessKey="key1" />);
    await screen.findByText('RKM-1001');
    fetch
      .mockImplementationOnce(() => json({ code: 'PRICE_CHANGED', message: 'x' }, 409))
      .mockImplementationOnce(() => json({ ...priced, priceCents: 30000 }));
    await userEvent.click(screen.getByRole('button', { name: /^Accept/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('price has just changed');
    expect(screen.getByRole('button', { name: 'Accept 300,00 €' })).toBeInTheDocument();
  });

  it('asks for a change', async () => {
    render(<CustomRequest accessKey="key1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Ask for a change' }));
    await userEvent.type(screen.getByLabelText('What should we change?'), 'Notch lapel');
    fetch.mockImplementationOnce(() => json({ ...priced, status: 'NEW', priceCents: null }));
    await userEvent.click(screen.getByRole('button', { name: 'Send to the tailor' }));
    expect(JSON.parse(fetch.mock.calls[1]![1]!.body as string)).toEqual({
      message: 'Notch lapel',
    });
    expect(await screen.findByText('The tailor is checking your request.')).toBeInTheDocument();
  });

  it('thanks right after sending, and says when the link is wrong', async () => {
    query = 'new=1';
    fetch.mockImplementation(() => json({ ...priced, status: 'NEW', priceCents: null }));
    const { unmount } = render(<CustomRequest accessKey="key1" />);
    expect(await screen.findByText(/Thank you/)).toBeInTheDocument();
    unmount();
    fetch.mockImplementation(() => json({ code: 'NOT_FOUND', message: 'x' }, 404));
    render(<CustomRequest accessKey="nope" />);
    expect(await screen.findByRole('alert')).toHaveTextContent('could not find this request');
  });
});
