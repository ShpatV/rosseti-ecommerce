import { render, screen } from '@testing-library/react';
import { Hero } from './Hero';

const banner = {
  id: 'b1',
  title: 'Koleksioni Vjeshtë/Dimër',
  subtitle: 'Coats, knitwear and tailoring',
  ctaLabel: 'Shop now',
  ctaHref: '/shop?sort=newest',
  imageUrl: 'https://media.rosseti-ks.com/hero.jpg',
  mobileImageUrl: 'https://media.rosseti-ks.com/hero-m.jpg',
  alt: 'Camel coat on a mannequin',
};

describe('Hero', () => {
  it('shows the campaign headline, CTA and both art-directed images', () => {
    render(<Hero banners={[banner]} />);

    expect(screen.getByRole('heading', { level: 1, name: /koleksioni/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Shop now' })).toHaveAttribute(
      'href',
      '/shop?sort=newest',
    );
    const imgs = screen.getAllByRole('img', { name: 'Camel coat on a mannequin' });
    expect(imgs).toHaveLength(2);
  });

  it('falls back to a branded hero when no campaign is live', () => {
    render(<Hero banners={[]} />);

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /shop the collection/i })).toHaveAttribute(
      'href',
      '/shop',
    );
  });
});
