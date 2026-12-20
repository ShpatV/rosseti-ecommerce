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

  it('falls back to the house campaign photos when no campaign is live', () => {
    render(<Hero banners={[]} />);
    const imgs = screen.getAllByAltText(/rosseti campaign/i);
    expect(imgs).toHaveLength(2);
    expect(imgs.map((i) => i.getAttribute('src')).join(' ')).toMatch(
      /hero-mobile.*hero-desktop|hero-desktop.*hero-mobile/,
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /shop the collection/i })).toHaveAttribute(
      'href',
      '/shop',
    );
  });
});

describe('Hero opening animation', () => {
  it('splits the headline into words for the staggered reveal but keeps one accessible name', () => {
    render(<Hero banners={[banner]} />);
    const h1 = screen.getByRole('heading', { level: 1 });
    expect(h1).toHaveAccessibleName('Koleksioni Vjeshtë/Dimër');
    expect(h1.querySelectorAll('[data-word]')).toHaveLength(2);
  });
});
