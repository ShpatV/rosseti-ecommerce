import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { ForgotPasswordForm, ResetPasswordForm } from './PasswordForms';

const push = vi.fn();
let search = new URLSearchParams();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  useSearchParams: () => search,
}));

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));

describe('ForgotPasswordForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('asks for the email and confirms without saying whether it has an account', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) => reply({ ok: true }, 202));
    vi.stubGlobal('fetch', fetchMock);
    render(<ForgotPasswordForm />);

    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Email'), 'arta@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'If arta@example.com has an account, a reset link is on its way. It works for 1 hour.',
    );
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/auth/password/forgot');
    expect(JSON.parse(String(init!.body))).toEqual({ email: 'arta@example.com' });
  });

  it('speaks Albanian under /sq and explains rate limits', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ code: 'RATE_LIMITED' }, 429)),
    );
    render(
      <I18nProvider locale="sq">
        <ForgotPasswordForm />
      </I18nProvider>,
    );
    await userEvent.type(screen.getByLabelText('Email'), 'arta@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Dërgo lidhjen' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Shumë përpjekje');
  });
});

describe('ResetPasswordForm', () => {
  beforeEach(() => {
    push.mockReset();
    search = new URLSearchParams('token=abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG');
  });
  afterEach(() => vi.unstubAllGlobals());

  it('checks both passwords, saves and goes to the account', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) =>
      reply({ id: 'c1', email: 'arta@example.com', name: 'Arta' }),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<ResetPasswordForm />);

    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password');
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'a brand new passwor');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(screen.getByText('The passwords do not match.')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'd');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    expect(push).toHaveBeenCalledWith('/account');
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/auth/password/reset');
    expect(JSON.parse(String(init!.body))).toEqual({
      token: 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG',
      password: 'a brand new password',
    });
  });

  it('offers a new link when this one is used or expired', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ code: 'INVALID_RESET_LINK', message: 'x' }, 400)),
    );
    render(<ResetPasswordForm />);
    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password');
    await userEvent.type(screen.getByLabelText('Repeat the new password'), 'a brand new password');
    await userEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This link is invalid or has expired.',
    );
    expect(screen.getByRole('link', { name: 'Ask for a new link' })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('says so straight away when the link has no token', () => {
    search = new URLSearchParams();
    render(<ResetPasswordForm />);
    expect(screen.getByRole('alert')).toHaveTextContent('This link is invalid or has expired.');
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument();
  });
});
