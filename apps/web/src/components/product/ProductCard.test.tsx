import { render, screen } from '@testing-library/react';
import { ProductCard } from './ProductCard';

const product = {
  slug: 'oversized-tee-black',
  name: 'Oversized Tee',
  priceCents: 2490,
  imageUrl: '/placeholder.svg',
  inStock: true,
};

describe('ProductCard', () => {
  it('links to the product page with name and price', () => {
    render(<ProductCard product={product} />);

    const link = screen.getByRole('link', { name: /oversized tee/i });
    expect(link).toHaveAttribute('href', '/products/oversized-tee-black');
    expect(screen.getByText('24,90 €')).toBeInTheDocument();
  });

  it('shows a sold-out badge when nothing is in stock', () => {
    render(<ProductCard product={{ ...product, inStock: false }} />);

    expect(screen.getByText(/sold out/i)).toBeInTheDocument();
  });

  it('has alt text for the image', () => {
    render(<ProductCard product={product} />);

    expect(screen.getByRole('img')).toHaveAttribute('alt', 'Oversized Tee');
  });
});
