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

  it('shows address, hours and phone from the shop details, and a map link', () => {
    render(
      <PromoStrip
        locale="sq"
        shop={{
          name: 'Rosseti',
          address: 'Albi Mall, Kati III',
          city: 'Prishtinë',
          hours: '10:00 – 22:00',
          phone: '+383 49 000 000',
        }}
      />,
    );
    expect(screen.getByText('Hapur 10:00 – 22:00')).toBeInTheDocument();
    expect(screen.getByText('Prishtinë')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '+383 49 000 000' })).toHaveAttribute(
      'href',
      'tel:+38349000000',
    );
    expect(screen.getByRole('link', { name: 'Bli online' })).toHaveAttribute('href', '/sq/shop');
    expect(screen.getByRole('link', { name: 'Shiko në hartë' }).getAttribute('href')).toMatch(
      /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Rosseti/,
    );
  });

  it('never invents opening hours', () => {
    render(<PromoStrip />);
    expect(screen.queryByText(/open/i)).toBeNull();
  });

  it('keeps store details out of a campaign', () => {
    render(
      <PromoStrip
        banner={{
          id: 'p',
          title: 'Bajram',
          subtitle: null,
          ctaLabel: null,
          ctaHref: null,
          imageUrl: null,
          mobileImageUrl: null,
          alt: null,
        }}
        shop={{ name: 'Rosseti', hours: '10:00 – 22:00' }}
      />,
    );
    expect(screen.queryByText(/22:00/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'View on map' })).toBeNull();
  });

  it('localizes the store photo description', () => {
    render(<PromoStrip locale="sq" />);
    expect(screen.getByRole('img', { name: /dyqani rosseti/i })).toBeInTheDocument();
  });
});
