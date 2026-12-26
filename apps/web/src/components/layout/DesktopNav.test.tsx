import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DesktopNav } from './DesktopNav';

let path = '/';
vi.mock('next/navigation', () => ({ usePathname: () => path }));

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
  afterEach(() => {
    path = '/';
  });

  it('marks the category being browsed, also from one of its sub-categories', () => {
    path = '/shop/tuxedos';
    render(<DesktopNav categories={categories} />);
    expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByRole('link', { name: 'Shoes' })).not.toHaveAttribute('aria-current');
  });

  it('lists New in, every category and Shop all', () => {
    render(<DesktopNav categories={categories} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(nav).toHaveTextContent(/New in.*Suits.*Shoes.*Shop all/);
  });

  it('links the custom-made section while it is open', () => {
    path = '/custom';
    const { rerender } = render(<DesktopNav categories={categories} custom />);
    const link = screen.getByRole('link', { name: 'Custom made' });
    expect(link).toHaveAttribute('href', '/custom');
    expect(link).toHaveAttribute('aria-current', 'page');
    rerender(<DesktopNav categories={categories} />);
    expect(screen.queryByRole('link', { name: 'Custom made' })).not.toBeInTheDocument();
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
