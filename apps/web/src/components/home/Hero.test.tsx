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
    // One picture, two crops: the browser downloads only the one it shows.
    const img = screen.getByRole('img', { name: 'Camel coat on a mannequin' });
    expect(img).toHaveAttribute('fetchpriority', 'high');
    expect(img.getAttribute('src')).toContain('hero-m.jpg');
    const wide = img.closest('picture')!.querySelector('source')!;
    expect(wide).toHaveAttribute('media', '(min-width: 768px)');
    expect(wide.getAttribute('srcset')).toContain('hero.jpg');
  });

  it('falls back to the house campaign photos when no campaign is live', () => {
    render(<Hero banners={[]} />);
    const img = screen.getByAltText(/rosseti campaign/i);
    expect(img.getAttribute('src')).toContain('hero-mobile');
    expect(img.closest('picture')!.querySelector('source')!.getAttribute('srcset')).toContain(
      'hero-desktop',
    );

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /shop the collection/i })).toHaveAttribute(
      'href',
      '/shop',
    );
  });
});

describe('Hero under the header', () => {
  it('marks the hero that opens the page, so the header can sit on the photo', () => {
    const { container, rerender } = render(<Hero banners={[]} lead />);
    expect(container.querySelector('[data-lead-hero]')).not.toBeNull();
    rerender(<Hero banners={[]} />);
    expect(container.querySelector('[data-lead-hero]')).toBeNull();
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
