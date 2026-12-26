import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RowMenu } from './RowMenu';

describe('RowMenu', () => {
  it('keeps the actions of a row behind one button', async () => {
    const onEdit = vi.fn();
    render(<RowMenu label="Actions for Suits" items={[{ label: 'Edit', onSelect: onEdit }]} />);

    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Suits' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Edit' }));
    expect(onEdit).toHaveBeenCalledOnce();
  });

  it('asks before an action that cannot be undone', async () => {
    const onDelete = vi.fn();
    render(
      <RowMenu
        label="Actions for Suits"
        items={[
          {
            label: 'Delete',
            danger: true,
            confirm: { title: 'Delete Suits?', action: 'Yes, delete' },
            onSelect: onDelete,
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Actions for Suits' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete' }));
    expect(await screen.findByRole('alertdialog', { name: 'Delete Suits?' })).toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(onDelete).toHaveBeenCalledOnce();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  });
});
