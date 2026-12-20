import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AddedToBag } from './AddedToBag';

const item = {
  name: 'Navy suit',
  size: '50',
  color: 'Navy',
  priceCents: 24900,
  imageUrl: undefined,
};

describe('AddedToBag', () => {
  it('confirms the item and offers the bag and checkout', async () => {
    const onClose = vi.fn();
    render(<AddedToBag item={item} count={2} onClose={onClose} />);
    const dialog = screen.getByRole('dialog', { name: 'Added to your bag' });
    expect(dialog).toHaveTextContent('Navy suit');
    expect(dialog).toHaveTextContent('50 · Navy');
    expect(screen.getByRole('link', { name: 'View bag (2)' })).toHaveAttribute('href', '/cart');
    expect(screen.getByRole('link', { name: 'Checkout' })).toHaveAttribute('href', '/checkout');
    expect(screen.getByRole('button', { name: 'Continue shopping' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes from the close button and the backdrop', async () => {
    const onClose = vi.fn();
    render(<AddedToBag item={item} count={1} onClose={onClose} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await userEvent.click(screen.getByTestId('added-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
