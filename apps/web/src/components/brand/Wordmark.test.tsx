import { render, screen } from '@testing-library/react';
import { Wordmark } from './Wordmark';

describe('Wordmark', () => {
  it('renders the logo as crisp text with an accessible name', () => {
    render(<Wordmark />);

    expect(screen.getByRole('img', { name: 'Rosseti' })).toHaveTextContent('ROSSETI');
  });

  it('supports the letter-spaced variant used on campaign imagery', () => {
    render(<Wordmark variant="spaced" />);

    expect(screen.getByRole('img', { name: 'Rosseti' }).className).toMatch(/spaced/);
  });
});
