import { render, screen } from '@testing-library/react';
import { Wordmark } from './Wordmark';

describe('Wordmark', () => {
  it('renders the logo as a vector SVG with an accessible name', () => {
    render(<Wordmark />);

    const logo = screen.getByRole('img', { name: 'Rosseti' });
    expect(logo.tagName.toLowerCase()).toBe('svg');
    expect(logo.querySelector('path')).toHaveAttribute('fill', 'currentColor');
  });

  it('supports the letter-spaced variant used on campaign imagery', () => {
    render(<Wordmark variant="spaced" />);

    expect(screen.getByRole('img', { name: 'Rosseti' }).getAttribute('class')).toMatch(/spaced/);
  });
});
