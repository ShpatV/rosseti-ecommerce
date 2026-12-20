import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PageEditor } from './PageEditor';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

const page = {
  slug: 'delivery',
  titleEn: 'Delivery & payment',
  titleSq: 'Dërgesa dhe pagesa',
  bodyEn: 'We deliver across Kosovo.',
  bodySq: 'Dërgojmë në gjithë Kosovën.',
  published: true,
  version: 0,
  edited: false,
  updatedAt: null,
};

describe('PageEditor', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('edits both languages with a live preview and saves with the loaded version', async () => {
    const fetchMock = vi.fn((_u: string, init?: RequestInit) =>
      init?.method === 'PUT'
        ? reply({ ...page, ...JSON.parse(String(init.body)), version: 1, edited: true })
        : reply(page),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<PageEditor slug="delivery" />);

    const body = await screen.findByLabelText('Text (English)');
    await userEvent.clear(body);
    await userEvent.type(body, '## Prishtina{enter}Next day.');
    expect(screen.getByRole('heading', { level: 2, name: 'Prishtina' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('tab', { name: 'Albanian' }));
    await userEvent.clear(screen.getByLabelText('Title (Albanian)'));
    await userEvent.type(screen.getByLabelText('Title (Albanian)'), 'Dërgesa');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saved. The shop shows it within a minute.',
    );
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(String(put[0])).toContain('/v1/admin/pages/delivery');
    expect(JSON.parse(String(put[1]!.body))).toEqual({
      titleEn: 'Delivery & payment',
      titleSq: 'Dërgesa',
      bodyEn: '## Prishtina\nNext day.',
      bodySq: 'Dërgojmë në gjithë Kosovën.',
      published: true,
      version: 0,
    });
  });

  it('warns instead of overwriting when someone else saved first', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: RequestInit) =>
        init?.method === 'PUT' ? reply({ code: 'STALE_EDIT', message: 'x' }, 409) : reply(page),
      ),
    );
    render(<PageEditor slug="delivery" />);
    await screen.findByLabelText('Text (English)');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Someone else saved this page while you were editing.',
    );
    expect(screen.getByRole('button', { name: 'Load their version' })).toBeInTheDocument();
  });

  it('can hide a page from the shop', async () => {
    const fetchMock = vi.fn((_u: string, init?: RequestInit) =>
      init?.method === 'PUT' ? reply({ ...page, published: false, version: 1 }) : reply(page),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<PageEditor slug="delivery" />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Show in the shop' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Saved. The page is hidden from the shop within a minute.',
    );
    const put = fetchMock.mock.calls.find(([, i]) => i?.method === 'PUT')!;
    expect(JSON.parse(String(put[1]!.body)).published).toBe(false);
  });
});
