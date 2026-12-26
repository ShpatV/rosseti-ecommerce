import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TeamManager } from './TeamManager';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));

const member = (over = {}) => ({
  id: 's2',
  email: 'shop@rosseti-ks.com',
  name: 'Drita',
  role: 'STAFF',
  active: true,
  lastLoginAt: '2026-12-19T10:00:00.000Z',
  locked: false,
  createdAt: '2026-12-01T10:00:00.000Z',
  ...over,
});
const team = [
  member({ id: 's1', email: 'boss@rosseti-ks.com', name: 'Boss', role: 'ADMIN' }),
  member(),
];

/** Picks an action from Drita's row menu. */
const act = async (item: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'Actions for Drita' }));
  await userEvent.click(await screen.findByRole('menuitem', { name: item }));
};

describe('TeamManager', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('lists the team with role, status and last sign-in, marking yourself', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply(team)),
    );
    render(<TeamManager currentId="s1" />);
    const boss = await screen.findByRole('row', { name: /boss@rosseti-ks.com/ });
    expect(within(boss).getByText('(you)')).toBeInTheDocument();
    expect(within(boss).queryByRole('button', { name: /switch off/i })).not.toBeInTheDocument();
    const drita = screen.getByRole('row', { name: /shop@rosseti-ks.com/ });
    expect(within(drita).getByText('Active')).toBeInTheDocument();
    expect(within(drita).getByRole('combobox', { name: 'Role for Drita' })).toHaveValue('STAFF');
  });

  it('adds a team member and validates the password length first', async () => {
    const fetchMock = vi.fn((_u: string, init?: RequestInit) =>
      init?.method === 'POST'
        ? reply(member({ id: 's3', email: 'arben@rosseti-ks.com', name: 'Arben' }), 201)
        : reply(team),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<TeamManager currentId="s1" />);
    await screen.findByRole('row', { name: /shop@rosseti-ks.com/ });

    await userEvent.click(screen.getByRole('button', { name: 'Add person' }));
    const form = await screen.findByRole('form', { name: 'Add a team member' });
    await userEvent.type(within(form).getByLabelText('Name'), 'Arben');
    await userEvent.type(within(form).getByLabelText('Email'), 'arben@rosseti-ks.com');
    await userEvent.type(within(form).getByLabelText('Temporary password'), 'short');
    await userEvent.click(within(form).getByRole('button', { name: 'Add' }));
    expect(within(form).getByText('Use at least 12 characters.')).toBeInTheDocument();

    await userEvent.type(within(form).getByLabelText('Temporary password'), ' and longer now');
    await userEvent.click(within(form).getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('row', { name: /arben@rosseti-ks.com/ })).toBeInTheDocument();
    const post = fetchMock.mock.calls.find(([, i]) => i?.method === 'POST')!;
    expect(JSON.parse(String(post[1]!.body))).toEqual({
      name: 'Arben',
      email: 'arben@rosseti-ks.com',
      role: 'STAFF',
      password: 'short and longer now',
    });
  });

  it('changes a role, switches someone off, and sets a new password', async () => {
    const fetchMock = vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        return reply(member(JSON.parse(String(init.body))));
      }
      if (String(url).endsWith('/password')) return reply(null, 204);
      return reply(team);
    });
    vi.stubGlobal('fetch', fetchMock);
    render(<TeamManager currentId="s1" />);
    const row = await screen.findByRole('row', { name: /shop@rosseti-ks.com/ });

    await userEvent.selectOptions(
      within(row).getByRole('combobox', { name: 'Role for Drita' }),
      'ADMIN',
    );
    await act('Switch off');
    expect(await within(row).findByText('Switched off')).toBeInTheDocument();
    const patches = fetchMock.mock.calls.filter(([, i]) => i?.method === 'PATCH');
    expect(patches.map(([, i]) => JSON.parse(String(i!.body)))).toEqual([
      { role: 'ADMIN' },
      { active: false },
    ]);

    await act('Set a new password');
    await userEvent.type(
      await screen.findByLabelText('New password for Drita'),
      'a fresh long password',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Set password' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Password changed. Drita was signed out everywhere.',
    );
  });

  it('shows API errors next to the table', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_u: string, init?: RequestInit) =>
        init?.method === 'PATCH'
          ? reply({ code: 'BAD_REQUEST', message: 'Keep at least one active admin.' }, 400)
          : reply(team),
      ),
    );
    render(<TeamManager currentId="s1" />);
    await screen.findByRole('row', { name: /shop@rosseti-ks.com/ });
    await act('Switch off');
    expect(await screen.findByRole('alert')).toHaveTextContent('Keep at least one active admin.');
  });
});
