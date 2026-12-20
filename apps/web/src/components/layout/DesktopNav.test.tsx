import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DesktopNav } from './DesktopNav';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const categories = [
  {
    slug: 'suits',
    name: 'Suits',
    imageUrl: '/images/products/navy-wool-suit.webp',
    children: [{ slug: 'tuxedos', name: 'Tuxedos', imageUrl: null, children: [] }],
  },
  { slug: 'shoes', name: 'Shoes', imageUrl: null, children: [] },
];

describe('DesktopNav', () => {
  it('lists New in, every category and Shop all', () => {
    render(<DesktopNav categories={categories} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toHaveTextContent(/New in.*Suits.*Shoes.*Shop all/);
  });

  it('opens a category panel on hover with its links and photo', async () => {
    render(<DesktopNav categories={categories} />);
    const suits = screen.getByRole('link', { name: 'Suits' });
    expect(suits).toHaveAttribute('aria-expanded', 'false');

    fireEvent.mouseEnter(suits.closest('li')!);
    expect(suits).toHaveAttribute('aria-expanded', 'true');
    const panel = document.getElementById(suits.getAttribute('aria-controls')!)!;
    expect(panel).toBeVisible();
    expect(screen.getByRole('link', { name: 'Tuxedos' })).toHaveAttribute('href', '/shop/tuxedos');
    expect(screen.getByRole('link', { name: /view all/i })).toHaveAttribute('href', '/shop/suits');
    expect(screen.getByRole('link', { name: /new arrivals/i })).toHaveAttribute(
      'href',
      '/shop/suits?sort=newest',
    );
    expect(panel.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('opens on keyboard focus so Tab reaches the panel, and Escape closes it', async () => {
    render(<DesktopNav categories={categories} />);
    await userEvent.tab(); // New in
    await userEvent.tab(); // Suits
    const suits = screen.getByRole('link', { name: 'Suits' });
    expect(suits).toHaveFocus();
    expect(suits).toHaveAttribute('aria-expanded', 'true');

    await userEvent.tab();
    expect(screen.getByRole('link', { name: /view all/i })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(suits).toHaveAttribute('aria-expanded', 'false');
    expect(suits).toHaveFocus();
  });
});
