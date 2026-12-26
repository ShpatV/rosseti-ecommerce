import { render, screen } from '@testing-library/react';
import { FeaturedCategory } from './FeaturedCategory';

const category = { slug: 'suits', name: 'Kostume', imageUrl: null, productCount: 6, children: [] };
const product = (i: number, priceCents: number) => ({
  id: `p${i}`,
  slug: `suit-${i}`,
  name: `Suit ${i}`,
  priceCents,
  imageUrl: null,
  hoverImageUrl: null,
  inStock: true,
  sizes: [],
  colors: [],
  category: null,
});

describe('FeaturedCategory', () => {
  it('shows up to four products, the lowest price and one way to the rest', () => {
    const products = [349_00, 249_00, 299_00, 279_00, 199_00].map((c, i) => product(i, c));
    render(
      <FeaturedCategory category={category} products={products} fromCents={199_00} locale="sq" />,
    );
    expect(screen.getByRole('region', { name: 'Kostume' })).toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(4);
    expect(screen.getByText('Çmimet nga 199,00 €')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Zbulo: Kostume' })).toHaveAttribute(
      'href',
      '/sq/shop/suits',
    );
  });

  it('uses the heading from the admin', () => {
    render(<FeaturedCategory category={category} products={[product(1, 1)]} title="Dasma 2027" />);
    expect(screen.getByRole('heading', { name: 'Dasma 2027' })).toBeInTheDocument();
  });

  it('stays away without products', () => {
    const { container } = render(<FeaturedCategory category={category} products={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
