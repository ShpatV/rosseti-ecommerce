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
  salePriceCents: null,
  saleStartsAt: null,
  saleEndsAt: null,
  fit: null,
  modelHeightCm: null,
  modelSize: null,
  look: [],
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

describe('ProductEditor merchandising', () => {
  afterEach(() => vi.unstubAllGlobals());

  const shirt = { id: 'p2', name: 'White Shirt', status: 'ACTIVE' };
  const setup = async (over = {}) => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'PATCH'
        ? reply(product({ version: 6 }))
        : url.includes('categories')
          ? reply([])
          : url.includes('/products?')
            ? reply({ items: [shirt], total: 1, page: 1, totalPages: 1 })
            : reply(product(over)),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ProductEditor id="p1" />);
    await screen.findByDisplayValue('Navy Suit');
    return {
      save: () => userEvent.click(screen.getByRole('button', { name: /^save/i })),
      sent: () => {
        const call = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH');
        return call && JSON.parse(String(call[1]!.body));
      },
    };
  };

  it('puts the product on sale by percentage and says what shoppers will see', async () => {
    const { save, sent } = await setup();
    await userEvent.click(screen.getByRole('button', { name: '20%' }));
    expect(screen.getByLabelText('Sale price (€)')).toHaveValue('199,20');
    expect(screen.getByText(/Shoppers see 199,20 €.*−20%/)).toBeInTheDocument();
    await save();
    await screen.findByRole('status');
    expect(sent()).toMatchObject({ priceCents: 24900, salePriceCents: 19920, saleEndsAt: null });
  });

  it('refuses a sale price that is not lower', async () => {
    const { save, sent } = await setup();
    await userEvent.type(screen.getByLabelText('Sale price (€)'), '249');
    await save();
    expect(await screen.findByRole('alert')).toHaveTextContent('must be lower');
    expect(sent()).toBeUndefined();
  });

  it('ends the sale, keeping nothing of its dates', async () => {
    const { save, sent } = await setup({
      salePriceCents: 19900,
      saleEndsAt: '2027-01-10T10:00:00.000Z',
    });
    await userEvent.click(screen.getByRole('button', { name: 'No sale' }));
    await save();
    await screen.findByRole('status');
    expect(sent()).toMatchObject({ salePriceCents: null, saleStartsAt: null, saleEndsAt: null });
  });

  it('saves the fit, the model and the look', async () => {
    const { save, sent } = await setup();
    await userEvent.selectOptions(screen.getByLabelText('Fit'), 'SLIM');
    await userEvent.type(screen.getByLabelText('Model’s height (cm)'), '187');
    await userEvent.type(screen.getByLabelText('Size the model wears'), 'M');
    await userEvent.type(screen.getByLabelText('Find a product to add'), 'white');
    await userEvent.click(await screen.findByRole('button', { name: '+ White Shirt' }));
    await save();
    await screen.findByRole('status');
    expect(sent()).toMatchObject({
      fit: 'SLIM',
      modelHeightCm: 187,
      modelSize: 'M',
      lookIds: ['p2'],
    });
  });

  it('ties a photo to one of the colors', async () => {
    const variant = { sku: 'A', size: 'M', stockQty: 1, priceCents: null };
    const { save, sent } = await setup({
      images: [{ id: 'i1', url: '/a.jpg', alt: 'Front', color: null, position: 0 }],
      variants: [
        { ...variant, id: 'v1', color: 'Navy' },
        { ...variant, id: 'v2', sku: 'B', color: 'Grey' },
      ],
    });
    await userEvent.selectOptions(screen.getByLabelText('Shows the color'), 'Grey');
    await save();
    await screen.findByRole('status');
    expect(sent().images).toEqual([{ url: '/a.jpg', alt: 'Front', color: 'Grey' }]);
  });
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

  it('edits the Albanian copy and sends blanks as null so English is used', async () => {
    const fetch = vi.fn((url: string, init?: RequestInit) =>
      init?.method === 'PATCH'
        ? reply(product({ version: 6 }))
        : url.includes('categories')
          ? reply([])
          : reply(product({ nameSq: 'Kostum blu', descriptionSq: 'Lesh.' })),
    );
    vi.stubGlobal('fetch', fetch);
    render(<ProductEditor id="p1" />);
    const nameSq = await screen.findByLabelText('Name (Albanian)');
    expect(nameSq).toHaveValue('Kostum blu');
    await userEvent.clear(nameSq);
    await userEvent.type(nameSq, 'Kostum leshi blu');
    await userEvent.clear(screen.getByLabelText('Description (Albanian)'));
    await userEvent.type(screen.getByLabelText('Fabric & care (Albanian)'), '- 100% lesh');
    await userEvent.click(screen.getByRole('button', { name: /^save/i }));

    await screen.findByRole('status');
    const [, init] = fetch.mock.calls.find(([, i]) => i?.method === 'PATCH')!;
    expect(JSON.parse(String(init!.body))).toMatchObject({
      nameSq: 'Kostum leshi blu',
      descriptionSq: null,
      detailsSq: '- 100% lesh',
    });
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
