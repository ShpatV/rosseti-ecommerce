import { act, render, screen } from '@testing-library/react';
import { CartLink } from '@/components/cart/CartLink';
import { SavedLink } from '@/components/product/SavedLink';
import { AccountLink } from './AccountLink';

let count = 0;
vi.mock('@/components/cart/CartProvider', () => ({ useCart: () => ({ count }) }));

describe('header icon actions', () => {
  beforeEach(() => {
    count = 0;
    localStorage.clear();
  });

  it('shows the bag as an icon with a count badge and a spoken item count', () => {
    count = 3;
    render(<CartLink />);
    const link = screen.getByRole('link', { name: 'Bag, 3 items' });
    expect(link).toHaveAttribute('href', '/cart');
    expect(link.querySelector('svg')).not.toBeNull();
    expect(link.querySelector('[data-badge]')).toHaveTextContent('3');
  });

  it('hides the badge on an empty bag', () => {
    render(<CartLink />);
    const link = screen.getByRole('link', { name: 'Bag' });
    expect(link.querySelector('[data-badge]')).toBeNull();
  });

  it('shows saved items as a heart icon with a count', async () => {
    localStorage.setItem('rks_wishlist', JSON.stringify(['navy-suit', 'white-shirt']));
    await act(async () => {
      render(<SavedLink />);
    });
    const link = screen.getByRole('link', { name: 'Saved, 2 items' });
    expect(link).toHaveAttribute('href', '/wishlist');
    expect(link.querySelector('svg')).not.toBeNull();
    expect(link.querySelector('[data-badge]')).toHaveTextContent('2');
  });

  it('shows the account as a person icon with an accessible name', () => {
    render(<AccountLink />);
    const link = screen.getByRole('link', { name: 'Account' });
    expect(link).toHaveAttribute('href', '/account');
    expect(link.querySelector('svg')).not.toBeNull();
  });

  it('can show the text label next to the icon (mobile menu)', () => {
    render(<AccountLink withLabel />);
    expect(screen.getByText('Account')).toBeVisible();
  });
});
