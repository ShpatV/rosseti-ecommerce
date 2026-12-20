import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ChangePasswordForm } from './ChangePasswordForm';

const reply = (body: unknown, status = 200) =>
  Promise.resolve(new Response(body === null ? null : JSON.stringify(body), { status }));

describe('ChangePasswordForm', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('checks the new password twice, then saves', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) => reply(null, 204));
    vi.stubGlobal('fetch', fetchMock);
    render(<ChangePasswordForm />);
    await userEvent.type(screen.getByLabelText('Current password'), 'old password here');
    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'a brand new passw');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(screen.getByText('The new passwords do not match.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Repeat new password'), 'ord');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Password changed. Other devices were signed out.',
    );
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/admin/auth/password');
    expect(JSON.parse(String(init!.body))).toEqual({
      currentPassword: 'old password here',
      newPassword: 'a brand new password',
    });
  });

  it('says when the current password is wrong', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => reply({ code: 'WRONG_PASSWORD', message: 'x' }, 400)),
    );
    render(<ChangePasswordForm />);
    await userEvent.type(screen.getByLabelText('Current password'), 'nope nope');
    await userEvent.type(screen.getByLabelText('New password'), 'a brand new password');
    await userEvent.type(screen.getByLabelText('Repeat new password'), 'a brand new password');
    await userEvent.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your current password is not right.',
    );
  });
});
