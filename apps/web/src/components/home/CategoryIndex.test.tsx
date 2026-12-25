import { render, screen } from '@testing-library/react';
import { CategoryIndex } from './CategoryIndex';

const cats = [
  { slug: 'suits', name: 'Kostume', imageUrl: null, productCount: 4, children: [] },
  { slug: 'shirts', name: 'Këmisha', imageUrl: null, children: [] },
];

describe('CategoryIndex', () => {
  it('links every category with its product count', () => {
    render(<CategoryIndex categories={cats} locale="sq" />);
    const nav = screen.getByRole('navigation', { name: 'Kategoritë' });
    expect(nav).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kostume, 4 produkte' })).toHaveAttribute(
      'href',
      '/sq/shop/suits',
    );
    // No count from the API: just the name.
    expect(screen.getByRole('link', { name: 'Këmisha' })).toBeInTheDocument();
  });

  it('ends with the custom-made section while it is open', () => {
    render(<CategoryIndex categories={cats} locale="sq" custom />);
    expect(screen.getByRole('link', { name: 'Me porosi' })).toHaveAttribute('href', '/sq/custom');
  });

  it('renders nothing without categories', () => {
    const { container } = render(<CategoryIndex categories={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
