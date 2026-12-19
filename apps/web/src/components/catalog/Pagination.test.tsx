import { render, screen } from '@testing-library/react';
import { Pagination } from './Pagination';

describe('Pagination', () => {
  it('renders nothing for a single page', () => {
    const { container } = render(
      <Pagination page={1} totalPages={1} hrefFor={(p) => `?page=${p}`} />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('links to previous and next pages and marks the current one', () => {
    render(<Pagination page={2} totalPages={3} hrefFor={(p) => `/shop?page=${p}`} />);

    expect(screen.getByRole('link', { name: /previous/i })).toHaveAttribute('href', '/shop?page=1');
    expect(screen.getByRole('link', { name: /next/i })).toHaveAttribute('href', '/shop?page=3');
    expect(screen.getByText('2')).toHaveAttribute('aria-current', 'page');
  });

  it('has no previous link on the first page', () => {
    render(<Pagination page={1} totalPages={3} hrefFor={(p) => `?page=${p}`} />);

    expect(screen.queryByRole('link', { name: /previous/i })).toBeNull();
  });
});
