import { render, screen } from '@testing-library/react';
import { PromoStrip } from './PromoStrip';

describe('PromoStrip', () => {
  it('shows the store front with the visit-the-store copy when no campaign is set', () => {
    render(<PromoStrip />);
    expect(screen.getByRole('img', { name: /rosseti store/i }).getAttribute('src')).toContain(
      'store-front',
    );
    expect(screen.getByRole('heading', { name: 'Albi Mall, Kati III' })).toBeInTheDocument();
  });

  it('localizes the store photo description', () => {
    render(<PromoStrip locale="sq" />);
    expect(screen.getByRole('img', { name: /dyqani rosseti/i })).toBeInTheDocument();
  });
});
