import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from './I18nProvider';
import { MobileMenu } from '@/components/layout/MobileMenu';
import { Hero } from '@/components/home/Hero';
import { ProductCard } from '@/components/product/ProductCard';

vi.mock('next/navigation', () => ({ usePathname: () => '/sq' }));

const categories = [{ slug: 'suits', name: 'Suits', imageUrl: null, children: [] }];

describe('Albanian storefront', () => {
  it('translates the menu and keeps links in Albanian', async () => {
    render(
      <I18nProvider locale="sq">
        <MobileMenu categories={categories} />
      </I18nProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /hap menunë/i }));

    expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute('href', '/sq/shop/suits');
    expect(screen.getByRole('link', { name: /të rejat/i })).toHaveAttribute(
      'href',
      '/sq/shop?sort=newest',
    );
    expect(screen.getByRole('searchbox', { name: /kërko/i }).closest('form')).toHaveAttribute(
      'action',
      '/sq/shop',
    );
  });

  it('server components take the locale as a prop', () => {
    render(<Hero banners={[]} locale="sq" />);
    expect(screen.getByRole('link', { name: /shiko koleksionin/i })).toHaveAttribute(
      'href',
      '/sq/shop',
    );
  });

  it('localizes product links and badges', () => {
    render(
      <ProductCard
        locale="sq"
        product={{
          slug: 'navy-suit',
          name: 'Navy Suit',
          priceCents: 29900,
          imageUrl: '/placeholder.svg',
          inStock: false,
        }}
      />,
    );
    expect(screen.getByRole('link', { name: /navy suit/i })).toHaveAttribute(
      'href',
      '/sq/products/navy-suit',
    );
    expect(screen.getByText('Pa stok')).toBeInTheDocument();
  });
});
