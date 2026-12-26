import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CategoryManager } from './CategoryManager';

vi.mock('./AdminShell', () => ({ useStaff: () => ({ id: 's1', name: 'Boss', role: 'ADMIN' }) }));

const category = (over = {}) => ({
  id: 'c1',
  version: 2,
  slug: 'suits',
  name: 'Suits',
  nameSq: 'Kostume',
  parentId: null,
  sortOrder: 0,
  imageUrl: null,
  ...over,
});
const list = [
  category(),
  category({ id: 'c2', slug: 'tuxedos', name: 'Tuxedos', nameSq: null, parentId: 'c1' }),
  category({ id: 'c3', slug: 'shoes', name: 'Shoes', nameSq: 'Këpucë' }),
];

const stub = () => {
  const fetch = vi.fn((_url: string, init?: RequestInit) =>
    Promise.resolve(
      init?.method === 'DELETE'
        ? new Response(null, { status: 204 })
        : new Response(JSON.stringify(init?.method ? category() : list), { status: 200 }),
    ),
  );
  vi.stubGlobal('fetch', fetch);
  return (method: string) => fetch.mock.calls.find(([, i]) => i?.method === method);
};

const openMenu = async (name: string, item: string) => {
  await userEvent.click(await screen.findByRole('button', { name: `Actions for ${name}` }));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
};

describe('CategoryManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists categories in columns, each one inside its parent', async () => {
    stub();
    render(<CategoryManager />);
    const row = await screen.findByRole('row', { name: 'Suits' });
    expect(within(row).getByText('Kostume')).toBeInTheDocument();
    expect(within(row).getByText('/suits')).toBeInTheDocument();
    const names = screen.getAllByRole('row').map((r) => r.getAttribute('aria-label'));
    expect(names.filter(Boolean)).toEqual(['Suits', 'Tuxedos', 'Shoes']);
    expect(
      within(screen.getByRole('row', { name: 'Tuxedos' })).getByText('Not translated'),
    ).toBeInTheDocument();
  });

  it('adds a category from a dialog', async () => {
    const call = stub();
    render(<CategoryManager />);
    await userEvent.click(await screen.findByRole('button', { name: 'Add category' }));
    const form = within(await screen.findByRole('dialog', { name: 'New category' }));
    await userEvent.type(form.getByLabelText('Name (English)'), 'Winter Coats');
    await userEvent.click(form.getByRole('button', { name: 'Add category' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(JSON.parse(String(call('POST')![1]!.body))).toEqual({
      name: 'Winter Coats',
      nameSq: null,
      slug: 'winter-coats',
      parentId: null,
      sortOrder: 0,
    });
  });

  it('renames a category from its menu', async () => {
    const call = stub();
    render(<CategoryManager />);
    await openMenu('Shoes', 'Edit names');
    const form = within(await screen.findByRole('dialog', { name: 'Edit Shoes' }));
    await userEvent.clear(form.getByLabelText('Name (English)'));
    await userEvent.type(form.getByLabelText('Name (English)'), 'Footwear');
    await userEvent.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(call('PATCH')).toBeTruthy());
    expect(call('PATCH')![0]).toContain('/c3');
    expect(JSON.parse(String(call('PATCH')![1]!.body))).toMatchObject({
      version: 2,
      name: 'Footwear',
      nameSq: 'Këpucë',
    });
  });

  it('deletes only after a second, clear yes', async () => {
    const call = stub();
    render(<CategoryManager />);
    await openMenu('Shoes', 'Delete');
    expect(await screen.findByRole('alertdialog', { name: 'Delete Shoes?' })).toBeInTheDocument();
    expect(call('DELETE')).toBeUndefined();
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    await waitFor(() => expect(call('DELETE')?.[0]).toContain('/c3'));
  });
});
