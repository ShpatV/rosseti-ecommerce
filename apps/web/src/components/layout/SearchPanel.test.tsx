import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchPanel } from './SearchPanel';

vi.mock('next/navigation', () => ({ usePathname: () => '/' }));

const categories = [{ slug: 'suits', name: 'Suits', imageUrl: null, children: [] }];

describe('SearchPanel', () => {
  it('opens a search field that submits to the shop and closes on Escape', async () => {
    render(<SearchPanel categories={categories} />);
    const toggle = screen.getByRole('button', { name: 'Search' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const box = screen.getByRole('searchbox', { name: /search products/i });
    expect(box).toHaveFocus();
    expect(box.closest('form')).toHaveAttribute('action', '/shop');
    expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute('href', '/shop/suits');

    await userEvent.keyboard('{Escape}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
  });

  it('is a modal drawer that keeps Tab inside', async () => {
    render(<SearchPanel categories={categories} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    const drawer = screen.getByRole('dialog', { name: 'Search products' });
    expect(drawer).toHaveAttribute('aria-modal', 'true');
    for (let i = 0; i < 8; i++) {
      await userEvent.tab();
      expect(drawer).toContainElement(document.activeElement as HTMLElement);
    }
    await userEvent.tab({ shift: true });
    expect(drawer).toContainElement(document.activeElement as HTMLElement);
  });

  it('closes when the page behind it is clicked', async () => {
    render(<SearchPanel categories={categories} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await userEvent.click(screen.getByTestId('search-scrim'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('closes with its close button', async () => {
    render(<SearchPanel categories={categories} />);
    await userEvent.click(screen.getByRole('button', { name: 'Search' }));
    await userEvent.click(screen.getByRole('button', { name: /close search/i }));
    expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
