import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthForms } from './AuthForms';

const push = vi.fn();
const refresh = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh }),
  useSearchParams: () => search,
}));

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('AuthForms', () => {
  beforeEach(() => {
    push.mockReset();
    search = new URLSearchParams();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('signs in and returns to the page the shopper wanted', async () => {
    search = new URLSearchParams('next=/account/orders');
    const fetch = vi.fn(() => reply({ id: 'c1', email: 'arta@example.com', name: 'Arta' }));
    vi.stubGlobal('fetch', fetch);
    render(<AuthForms />);

    await userEvent.type(screen.getByLabelText(/^email$/i), 'arta@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'a long enough password');
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(push).toHaveBeenCalledWith('/account/orders');
    expect(String((fetch.mock.calls[0] as unknown[])[0])).toContain('/v1/auth/login');
  });

  it('explains wrong details and a locked account', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce(() => reply({ code: 'UNAUTHORIZED' }, 401))
        .mockImplementationOnce(() => reply({ code: 'ACCOUNT_LOCKED' }, 423)),
    );
    render(<AuthForms />);
    await userEvent.type(screen.getByLabelText(/^email$/i), 'arta@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'nope');

    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/email or password/i);
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/15 minutes/i);
  });

  it('creates an account, checking the password length first', async () => {
    const fetch = vi.fn(() => reply({ id: 'c1', email: 'arta@example.com', name: 'Arta' }, 201));
    vi.stubGlobal('fetch', fetch);
    render(<AuthForms />);

    await userEvent.click(screen.getByRole('tab', { name: /create account/i }));
    await userEvent.type(screen.getByLabelText(/full name/i), 'Arta Krasniqi');
    await userEvent.type(screen.getByLabelText(/^email$/i), 'arta@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'short');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByLabelText(/^password/i)).toHaveAccessibleDescription(/at least 10/i);
    expect(fetch).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText(/^password/i), ' and longer');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(push).toHaveBeenCalledWith('/account');
    expect(
      JSON.parse(String((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body)),
    ).toEqual({
      name: 'Arta Krasniqi',
      email: 'arta@example.com',
      password: 'short and longer',
      locale: 'en',
    });
  });

  it('suggests signing in when the email already has an account', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ code: 'CONFLICT' }, 409)),
    );
    render(<AuthForms />);
    await userEvent.click(screen.getByRole('tab', { name: /create account/i }));
    await userEvent.type(screen.getByLabelText(/full name/i), 'Arta');
    await userEvent.type(screen.getByLabelText(/^email$/i), 'arta@example.com');
    await userEvent.type(screen.getByLabelText(/^password/i), 'a long enough password');
    await userEvent.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/already has an account/i);
  });

  it('links to the forgot-password page and sends the shop language on sign-up', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) =>
      reply({ id: 'c1', email: 'arta@example.com', name: 'Arta' }, 201),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<AuthForms />);
    expect(screen.getByRole('link', { name: 'Forgot password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    await userEvent.click(screen.getByRole('tab', { name: 'Create account' }));
    expect(screen.queryByRole('link', { name: 'Forgot password?' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/full name/i), 'Arta');
    await userEvent.type(screen.getByLabelText(/^email$/i), 'arta@example.com');
    await userEvent.type(screen.getByLabelText(/^password$/i), 'a long enough password');
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }));
    const [, init] = fetchMock.mock.calls[0]!;
    expect(JSON.parse(String(init!.body)).locale).toBe('en');
  });

  it('offers Google when it is set up, returning to the wanted page', () => {
    search = new URLSearchParams('next=/account/orders');
    render(<AuthForms google />);
    const link = screen.getByRole('link', { name: /continue with google/i });
    const url = new URL(link.getAttribute('href')!);
    expect(url.pathname).toBe('/v1/auth/google/start');
    expect(url.searchParams.get('next')).toBe('/account/orders');
    expect(url.searchParams.get('locale')).toBe('en');
  });

  it('hides Google when it is not set up', () => {
    render(<AuthForms />);
    expect(screen.queryByRole('link', { name: /google/i })).not.toBeInTheDocument();
  });

  it('says so when Google sign-in did not work', () => {
    search = new URLSearchParams('error=google');
    render(<AuthForms google />);
    expect(screen.getByRole('alert')).toHaveTextContent(/google sign-in did not work/i);
  });
});
