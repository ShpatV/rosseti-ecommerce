import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminForm } from './AdminForm';
import { ConfirmButton } from './ConfirmButton';
import { FormFooter } from './Message';
import { dismissToast, notify, Toaster } from './Toaster';

describe('AdminForm', () => {
  const setup = () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const onEdit = vi.fn();
    render(
      <AdminForm onSubmit={onSubmit} onEdit={onEdit}>
        <label>
          <span>Name</span>
          <input required />
        </label>
        <label>
          <span>Email</span>
          <input type="email" required />
        </label>
        <button type="submit">Save</button>
      </AdminForm>,
    );
    return { onSubmit, onEdit };
  };

  it('explains each problem under its field and moves to the first one', async () => {
    const { onSubmit } = setup();
    await userEvent.type(screen.getByLabelText('Email'), 'boss');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const name = screen.getByLabelText(/^Name/);
    expect(name.closest('label')).toHaveTextContent('Fill this in.');
    expect(name).toHaveFocus();
    expect(name).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^Email/).closest('label')).toHaveTextContent(
      'Enter an email like name@example.com.',
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a message once, however often Save is clicked, and drops it on the next edit', async () => {
    const { onSubmit, onEdit } = setup();
    await userEvent.type(screen.getByLabelText('Email'), 'boss@rosseti-ks.com');
    const save = screen.getByRole('button', { name: 'Save' });
    await userEvent.tripleClick(save);
    expect(screen.getAllByText('Fill this in.')).toHaveLength(1);

    onEdit.mockClear();
    await userEvent.type(screen.getByLabelText(/^Name/), 'A');
    expect(screen.queryByText('Fill this in.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Name')).not.toHaveAttribute('aria-invalid');
    expect(onEdit).toHaveBeenCalledTimes(1);
    await userEvent.click(save);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe('FormFooter', () => {
  it('shows one outcome at a time', async () => {
    const { rerender } = render(<FormFooter success="Saved.">x</FormFooter>);
    expect(screen.getByRole('status')).toHaveTextContent('Saved.');
    rerender(
      <FormFooter success="Saved." error="Could not save.">
        x
      </FormFooter>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Could not save.');
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });
});

describe('ConfirmButton', () => {
  it('needs a second, separate click; a double click changes nothing', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmButton confirm="Yes, delete" onConfirm={onConfirm}>
        Delete
      </ConfirmButton>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    expect(onConfirm).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });
});

describe('Toaster', () => {
  afterEach(() => {
    act(dismissToast);
    vi.useRealTimers();
  });

  it('replaces the last toast instead of stacking', async () => {
    render(<Toaster />);
    act(() => notify('Banner deleted.'));
    act(() => notify('Banner deleted.'));
    expect(screen.getAllByRole('status')).toHaveLength(1);
    act(() => notify('Could not delete.', 'error'));
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('leaves on its own, and a repeat stays longer', async () => {
    vi.useFakeTimers();
    render(<Toaster />);
    act(() => notify('Saved.'));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    act(() => notify('Saved.'));
    await act(() => vi.advanceTimersByTimeAsync(3000));
    expect(screen.getByRole('status')).toHaveTextContent('Saved.');
    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
