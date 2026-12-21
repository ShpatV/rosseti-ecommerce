import { render, screen, within } from '@testing-library/react';
import { CategoryTiles } from './CategoryTiles';

const cat = (slug: string, name: string, productCount?: number) => ({
  slug,
  name,
  productCount,
  imageUrl: null,
  children: [],
});

describe('CategoryTiles', () => {
  it('shows each category with a two-digit count that is spoken in full', () => {
    render(<CategoryTiles categories={[cat('suits', 'Suits', 9), cat('shoes', 'Shoes', 1)]} />);
    const suits = screen.getByRole('link', { name: 'Suits, 9 products' });
    expect(suits).toHaveAttribute('href', '/shop/suits');
    expect(suits).toHaveTextContent('09');
    expect(screen.getByRole('link', { name: 'Shoes, 1 product' })).toBeInTheDocument();
  });

  it('leaves the count out when the API does not send one', () => {
    render(<CategoryTiles categories={[cat('suits', 'Suits')]} />);
    expect(screen.getByRole('link', { name: 'Suits' })).toBeInTheDocument();
  });

  it('offers quick filters built from what is in the shop', () => {
    render(
      <CategoryTiles
        locale="sq"
        categories={[cat('suits', 'Kostume', 9)]}
        facets={{
          sizes: [{ value: 'M', count: 3 }],
          colors: [],
          priceCents: { min: 4500, max: 28900 },
        }}
      />,
    );
    const list = screen.getByRole('list', { name: 'Filtra të shpejtë' });
    expect(within(list).getByRole('link', { name: 'Masa M' })).toHaveAttribute(
      'href',
      '/sq/shop?size=M',
    );
    expect(within(list).getByRole('link', { name: 'Nën €100' })).toHaveAttribute(
      'href',
      '/sq/shop?max=10000',
    );
  });
});
