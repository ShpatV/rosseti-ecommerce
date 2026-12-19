import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from './LoginForm';

const push = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams('next=/admin/products'),
}));

function mockFetch(status: number, body: object) {
  globalThis.fetch = vi
    .fn()
    .mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    );
}

async function submit() {
  await userEvent.type(screen.getByLabelText(/email/i), 'boss@rosseti-ks.com');
  await userEvent.type(screen.getByLabelText(/password/i), 'correct horse battery');
  await userEvent.click(screen.getByRole('button', { name: /sign in/i }));
}

describe('LoginForm', () => {
  beforeEach(() => push.mockReset());

  it('signs in and returns to the page the user wanted', async () => {
    mockFetch(200, { id: '1', email: 'boss@rosseti-ks.com', role: 'ADMIN', name: 'Boss' });
    render(<LoginForm />);

    await submit();

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/v1/admin/auth/login'),
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    );
    expect(push).toHaveBeenCalledWith('/admin/products');
  });

  it('shows a generic error for bad credentials', async () => {
    mockFetch(401, { code: 'UNAUTHORIZED', message: 'Invalid email or password' });
    render(<LoginForm />);

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid email or password/i);
    expect(push).not.toHaveBeenCalled();
  });

  it('explains a locked account', async () => {
    mockFetch(423, { code: 'ACCOUNT_LOCKED', message: 'locked' });
    render(<LoginForm />);

    await submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(/locked.*15 minutes/i);
  });

  it('only follows safe, internal next= links', async () => {
    const { safeNext } = await import('./LoginForm');

    expect(safeNext('/admin/orders')).toBe('/admin/orders');
    expect(safeNext('https://evil.example')).toBe('/admin');
    expect(safeNext('//evil.example')).toBe('/admin');
    expect(safeNext(null)).toBe('/admin');
  });
});
