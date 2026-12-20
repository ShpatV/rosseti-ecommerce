import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { WISHLIST } from '@/lib/saved';
import { WishlistButton } from './WishlistButton';

describe('WishlistButton', () => {
  beforeEach(() => {
    localStorage.clear();
    WISHLIST.reset();
  });

  it('saves and unsaves the product with a pressed state screen readers hear', async () => {
    render(<WishlistButton slug="navy-suit" name="Navy suit" />);
    const button = screen.getByRole('button', { name: 'Save Navy suit to your wishlist' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(WISHLIST.get()).toEqual(['navy-suit']);
    const saved = screen.getByRole('button', { name: 'Remove Navy suit from your wishlist' });
    expect(saved).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(saved);
    expect(WISHLIST.get()).toEqual([]);
  });

  it('speaks Albanian under /sq', () => {
    render(
      <I18nProvider locale="sq">
        <WishlistButton slug="navy-suit" name="Kostum" />
      </I18nProvider>,
    );
    expect(
      screen.getByRole('button', { name: 'Ruaje Kostum te të preferuarat' }),
    ).toBeInTheDocument();
  });
});
