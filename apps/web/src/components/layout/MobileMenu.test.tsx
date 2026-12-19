import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MobileMenu } from './MobileMenu';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const categories = [
  { slug: 'suits', name: 'Suits', imageUrl: null, children: [] },
  { slug: 'shoes', name: 'Shoes', imageUrl: null, children: [] },
];

describe('MobileMenu', () => {
  it('opens and closes the menu with an accessible toggle', async () => {
    render(<MobileMenu categories={categories} />);
    const toggle = screen.getByRole('button', { name: /menu/i });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute('href', '/shop/suits');

    await userEvent.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('includes a product search that submits to the shop', async () => {
    render(<MobileMenu categories={categories} />);
    await userEvent.click(screen.getByRole('button', { name: /menu/i }));

    const search = screen.getByRole('searchbox', { name: /search/i });
    expect(search.closest('form')).toHaveAttribute('action', '/shop');
    expect(search).toHaveAttribute('name', 'q');
  });
});
