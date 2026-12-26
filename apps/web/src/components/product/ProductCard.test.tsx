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

  it('shows a sale: new price, old price crossed out and the percentage', () => {
    const { container } = render(
      <ProductCard product={{ ...product, priceCents: 19920, wasPriceCents: 24900 }} />,
    );
    expect(screen.getByText('−20%')).toBeInTheDocument();
    expect(container.querySelector('s')).toHaveTextContent('249,00 €');
    expect(container).toHaveTextContent(/Now 199,20 €, before 249,00 €/);
  });

  it('marks new products, but a sale comes first', () => {
    const { rerender } = render(<ProductCard product={{ ...product, isNew: true }} />);
    expect(screen.getByText('New')).toBeInTheDocument();
    rerender(<ProductCard product={{ ...product, isNew: true, wasPriceCents: 4980 }} />);
    expect(screen.queryByText('New')).toBeNull();
    expect(screen.getByText('−50%')).toBeInTheDocument();
  });

  it('names the link once: the photo is decorative next to the product name', () => {
    const { container } = render(<ProductCard product={product} />);

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.getByRole('link', { name: /oversized tee/i })).toBeInTheDocument();
  });

  it('preloads a second photo for the hover swap when there is one', () => {
    const { container } = render(
      <ProductCard product={{ ...product, hoverImageUrl: '/second.jpg' }} />,
    );

    const imgs = container.querySelectorAll('img');
    expect(imgs).toHaveLength(2);
    // Decorative duplicate of the same product: hidden from screen readers.
    expect(imgs[1]).toHaveAttribute('alt', '');
    expect(imgs[0]).toHaveAttribute('alt', '');
  });
});

describe('ProductCard colours', () => {
  it('shows a swatch per colour with the names for screen readers', () => {
    const { container } = render(
      <ProductCard
        product={{
          slug: 'polo',
          name: 'Knit Polo',
          priceCents: 5900,
          imageUrl: '/p.jpg',
          inStock: true,
          colors: ['Black', 'Navy', 'Camel', 'Cream', 'Olive', 'Burgundy'],
        }}
      />,
    );
    expect(
      screen.getByText('Colours: Black, Navy, Camel, Cream, Olive, Burgundy'),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('[data-size="xs"]')).toHaveLength(4);
    expect(screen.getByText('+2')).toBeInTheDocument();
  });
});
