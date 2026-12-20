import { render, screen } from '@testing-library/react';
import { ProductGrid } from './ProductGrid';

const categories = [
  { slug: 'suits', name: 'Suits', imageUrl: null, children: [] },
  { slug: 'shirts', name: 'Shirts', imageUrl: null, children: [] },
];

describe('ProductGrid empty states', () => {
  it('says a search found nothing and suggests categories', () => {
    render(<ProductGrid products={[]} query="zzzz" categories={categories} />);
    expect(screen.getByText('No results for “zzzz”')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Suits' })).toHaveAttribute('href', '/shop/suits');
    expect(screen.queryByText('No products match these filters.')).toBeNull();
  });

  it('offers to clear filters when filters emptied the list', () => {
    render(<ProductGrid products={[]} clearHref="/shop/suits" />);
    expect(screen.getByText('No products match these filters.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Clear all filters' })).toHaveAttribute(
      'href',
      '/shop/suits',
    );
  });
});
