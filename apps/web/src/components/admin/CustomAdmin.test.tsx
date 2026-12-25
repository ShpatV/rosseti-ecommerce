import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { suggestDeposit } from '@/lib/admin-custom';
import { adminQueryClient } from '@/lib/admin-query';
import { Toaster } from './Toaster';
import { CustomDetail } from './CustomDetail';
import { CustomList } from './CustomList';
import { CustomOptionsForm } from './CustomOptionsForm';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/admin' }));
vi.mock('./AdminShell', () => ({ useStaff: () => ({ role: 'ADMIN' }) }));

const summary = {
  id: 'c1',
  requestNumber: 'RKM-1001',
  status: 'NEW',
  garment: 'JACKET',
  quantity: 2,
  customerName: 'Arta Krasniqi',
  customerPhone: '+383 44 123 456',
  measureMethod: 'SELF',
  wantedBy: '2027-01-15T00:00:00.000Z',
  estimateCents: 50000,
  priceCents: null,
  createdAt: '2026-12-19T10:00:00.000Z',
};
const detail = (over = {}) => ({
  ...summary,
  accessKey: 'key1',
  locale: 'sq',
  customerId: null,
  customerEmail: 'arta@example.com',
  customerCity: null,
  design: {
    fabric: null,
    styles: { lapel: 'peak' },
    initials: null,
    logo: { place: 'chest', size: 'small' },
  },
  measurements: { fit: 'slim', values: { chest: 101.5 } },
  measurementFields: ['chest', 'sleeve'],
  visitOn: null,
  visitTime: null,
  people: null,
  notes: 'For a wedding',
  depositCents: null,
  depositPaidAt: null,
  shopMessage: null,
  changeRequest: null,
  staffNote: null,
  version: 3,
  nextStatuses: ['CANCELLED'],
  files: [
    {
      id: 'f1',
      kind: 'LOGO',
      originalName: 'logo.pdf',
      contentType: 'application/pdf',
      bytes: 2048,
      width: null,
      height: null,
    },
  ],
  history: [],
  ...over,
});
const options = {
  version: 0,
  styleGroups: [
    { key: 'lapel', garments: ['SUIT', 'JACKET'], choices: ['notch', 'peak'] },
    { key: 'collar', garments: ['SHIRT'], choices: ['classic', 'band'] },
  ],
  options: {
    enabled: true,
    builder: 'IMPROVED',
    looks: [
      {
        id: 'wedding',
        nameEn: 'Wedding',
        nameSq: 'Dasmë',
        garment: 'SUIT',
        fabricId: 'navy-wool',
        styles: { lapel: 'peak' },
        enabled: true,
      },
    ],
    depositPercent: 30,
    logoCents: 1500,
    initialsCents: 1000,
    garments: ['SUIT', 'JACKET', 'TROUSERS', 'WAISTCOAT', 'SHIRT', 'COAT', 'OTHER'].map((key) => ({
      key,
      enabled: true,
      baseCents: key === 'OTHER' ? 0 : 20000,
    })),
    fabrics: [
      {
        id: 'navy-wool',
        nameEn: 'Navy wool',
        nameSq: 'Lesh blu',
        color: '#1f2a44',
        pattern: 'plain',
        garments: ['SUIT'],
        extraCents: 0,
        imageUrl: null,
        enabled: true,
      },
    ],
    choices: { 'lapel.peak': { enabled: true, extraCents: 1000 } },
  },
};

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
let answer: (url: string, init?: RequestInit) => Promise<Response>;
/** The menu is always there; the tests decide about everything else. */
const fetch = vi.fn((url: string, init?: RequestInit) =>
  url.endsWith('/options') && !init?.method ? reply(options) : answer(url, init),
);
const sent = (method: string) => {
  const call = fetch.mock.calls.find(([, i]) => i?.method === method)!;
  return { url: call[0], body: JSON.parse(String(call[1]!.body)) };
};

beforeEach(() => {
  adminQueryClient().clear();
  fetch.mockClear();
  push.mockClear();
  vi.stubGlobal('fetch', fetch);
  answer = () => reply(detail());
});
afterEach(() => vi.unstubAllGlobals());

it('suggests a deposit in whole euros', () => {
  expect(suggestDeposit(34950, 30)).toBe(10500);
  expect(suggestDeposit(50, 100)).toBe(50);
});

describe('CustomList', () => {
  it('opens on requests to review, with counts and the estimate', async () => {
    answer = () =>
      reply({ items: [summary], total: 1, page: 1, totalPages: 1, counts: { NEW: 1, PRICED: 4 } });
    render(<CustomList />);
    expect(await screen.findByRole('link', { name: 'RKM-1001' })).toHaveAttribute(
      'href',
      '/admin/custom/c1',
    );
    expect(screen.getByText('Jacket × 2')).toBeInTheDocument();
    expect(screen.getByText('~ 500,00 €')).toBeInTheDocument();
    expect(screen.getByText('15 Jan 2027')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'To review (1)' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(fetch.mock.calls[0]![0]).toContain('group=review');
    await userEvent.click(screen.getByRole('tab', { name: 'Waiting for customer (4)' }));
    await waitFor(() => expect(fetch.mock.lastCall![0]).toContain('group=waiting'));
  });
});

describe('CustomDetail', () => {
  it('starts from the estimate, suggests the deposit and sends the price', async () => {
    render(<CustomDetail id="c1" />);
    const price = await screen.findByLabelText('Price for everything (€)');
    expect(price).toHaveValue('500,00');
    const deposit = screen.getByLabelText('Deposit before you start (€)');
    await waitFor(() => expect(deposit).toHaveValue('150,00'));
    await userEvent.clear(price);
    await userEvent.type(price, '600');
    expect(deposit).toHaveValue('180,00');
    answer = () => reply(detail({ status: 'PRICED', version: 4, priceCents: 60000 }));
    await userEvent.click(screen.getByRole('button', { name: 'Send price' }));
    expect(sent('PUT')).toMatchObject({
      url: expect.stringMatching(/requests\/c1\/price$/),
      body: { version: 3, priceCents: 60000, depositCents: 18000 },
    });
    expect(await screen.findByRole('button', { name: 'Send new price' })).toBeInTheDocument();
  });

  it('shows the wished visit, and a team with totals per size', async () => {
    answer = () =>
      reply(
        detail({
          visitOn: '2026-12-29T00:00:00.000Z',
          visitTime: 'morning',
          people: [
            { name: 'Besa', size: 'M', quantity: 2 },
            { name: 'Ilir', size: 'M', quantity: 1 },
            { name: 'Dea', size: 'S', quantity: 1 },
          ],
        }),
      );
    render(<CustomDetail id="c1" />);
    expect(
      await screen.findByRole('heading', { name: 'Wants to visit: 29 Dec 2026, morning' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Ilir' })).toBeInTheDocument();
    expect(screen.getByText('M × 3, S × 1')).toBeInTheDocument();
  });

  it('refuses a deposit above the price', async () => {
    render(<CustomDetail id="c1" />);
    const deposit = await screen.findByLabelText('Deposit before you start (€)');
    await userEvent.clear(deposit);
    await userEvent.type(deposit, '900');
    await userEvent.click(screen.getByRole('button', { name: 'Send price' }));
    expect(screen.getByRole('alert')).toHaveTextContent('deposit from 0 up to the price');
  });

  it('corrects the measurements after the fitting', async () => {
    render(<CustomDetail id="c1" />);
    expect(await screen.findByLabelText('Chest')).toHaveValue('101,5');
    await userEvent.type(screen.getByLabelText('Sleeve length'), '64,5');
    await userEvent.click(screen.getByRole('button', { name: 'Save measurements' }));
    expect(sent('PATCH').body).toEqual({
      version: 3,
      measurements: { fit: 'slim', values: { chest: 101.5, sleeve: 64.5 } },
    });
  });

  it('shows the fresh request when someone was faster', async () => {
    render(
      <>
        <CustomDetail id="c1" />
        <Toaster />
      </>,
    );
    await screen.findByLabelText('Chest');
    answer = (_url, init) =>
      init?.method === 'POST'
        ? reply({ code: 'CONFLICT', message: 'x' }, 409)
        : reply(detail({ status: 'PRICED', version: 4 }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel request' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel it' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('changed in the meantime');
  });

  it('lets an admin delete a closed request after confirming', async () => {
    answer = (_url, init) =>
      init?.method === 'DELETE'
        ? Promise.resolve(new Response(null, { status: 204 }))
        : reply(detail({ status: 'CANCELLED', nextStatuses: [] }));
    render(<CustomDetail id="c1" />);
    await userEvent.click(await screen.findByRole('button', { name: 'Delete request' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete for good' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/custom'));
  });
});

describe('CustomOptionsForm', () => {
  it('warns about the samples, adds a fabric and saves cents', async () => {
    answer = (_url, init) => reply({ ...JSON.parse(String(init!.body)), version: 1 });
    render(<CustomOptionsForm />);
    expect(await screen.findByRole('note')).toHaveTextContent('samples');
    const jacket = screen.getByLabelText('Jacket, price (€)');
    await userEvent.clear(jacket);
    await userEvent.type(jacket, '249,50');
    await userEvent.click(screen.getByRole('button', { name: 'Add a fabric' }));
    await userEvent.type(screen.getAllByLabelText('Name (English)')[1]!, 'Navy wool');
    await userEvent.click(screen.getByRole('button', { name: 'Save options' }));
    expect(screen.getByRole('alert')).toHaveTextContent('English and Albanian');
    await userEvent.type(screen.getAllByLabelText('Name (Albanian)')[1]!, 'Lesh blu');
    await userEvent.click(screen.getByRole('button', { name: 'Save options' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Saved');
    const { body } = sent('PUT');
    expect(body.version).toBe(0);
    expect(body.options.garments[1]).toEqual({ key: 'JACKET', enabled: true, baseCents: 24950 });
    expect(body.options.fabrics.map((f: { id: string }) => f.id)).toEqual([
      'navy-wool',
      'navy-wool-2',
    ]);
    expect(body.options.fabrics[1]).not.toHaveProperty('row');
    expect(body.options.choices['lapel.peak'].extraCents).toBe(1000);
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('switches the builder, uploads a fabric photo and adds a look', async () => {
    answer = (url, init) =>
      url.endsWith('/uploads/images')
        ? reply({ url: '/media/products/navy.webp', width: 1600, height: 1200 }, 201)
        : reply({ ...JSON.parse(String(init!.body)), version: 1 });
    render(<CustomOptionsForm />);
    await userEvent.click(await screen.findByRole('radio', { name: /Classic/ }));
    await userEvent.upload(
      screen.getByLabelText('Photo of Navy wool'),
      new File(['x'], 'navy.jpg', { type: 'image/jpeg' }),
    );
    expect(await screen.findByRole('button', { name: /Remove the photo/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add a look' }));
    await userEvent.type(screen.getAllByLabelText('Look name (English)')[1]!, 'Wedding');
    await userEvent.type(screen.getAllByLabelText('Look name (Albanian)')[1]!, 'Dasmë');
    await userEvent.click(screen.getByRole('button', { name: 'Save options' }));
    expect(await screen.findByText(/^Saved/)).toBeInTheDocument();
    const { options: o } = sent('PUT').body;
    expect(o.builder).toBe('CLASSIC');
    expect(o.fabrics[0].imageUrl).toBe('/media/products/navy.webp');
    expect(o.looks[1]).toEqual({
      id: 'wedding-2',
      nameEn: 'Wedding',
      nameSq: 'Dasmë',
      garment: 'SUIT',
      fabricId: 'navy-wool',
      styles: { lapel: 'notch' },
      enabled: true,
    });
  });

  it('says why a look is hidden from customers', async () => {
    render(<CustomOptionsForm />);
    await userEvent.click(await screen.findByLabelText('On offer'));
    expect(screen.getByText(/Hidden from customers: its fabric/)).toBeInTheDocument();
  });
});
