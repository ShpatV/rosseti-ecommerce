import { render, screen } from '@testing-library/react';
import { CategoryMarquee } from './CategoryMarquee';

const cats = [
  { slug: 'suits', name: 'Suits' },
  { slug: 'shirts', name: 'Shirts' },
] as never;

describe('CategoryMarquee', () => {
  it('scrolls the category names as decoration, hidden from screen readers', () => {
    const { container } = render(<CategoryMarquee categories={cats} />);
    const band = container.firstElementChild!;
    expect(band).toHaveAttribute('aria-hidden', 'true');
    // Two copies of the run make the loop seamless.
    expect(screen.getAllByText('Suits').length).toBeGreaterThanOrEqual(2);
  });

  it('renders nothing without categories', () => {
    const { container } = render(<CategoryMarquee categories={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
