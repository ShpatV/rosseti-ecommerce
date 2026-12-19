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

    expect(screen.getByRole('img', { name: 'Oversized Tee' })).toBeInTheDocument();
  });

  it('preloads a second photo for the hover swap when there is one', () => {
    const { container } = render(
      <ProductCard product={{ ...product, hoverImageUrl: '/second.jpg' }} />,
    );

    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(2);
    // Decorative duplicate of the same product: hidden from screen readers.
    expect(imgs[1]).toHaveAttribute('alt', '');
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });
});
