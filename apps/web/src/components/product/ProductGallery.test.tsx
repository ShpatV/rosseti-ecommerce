import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductGallery } from './ProductGallery';

const images = [
  { url: '/a.webp', alt: 'Front' },
  { url: '/b.webp', alt: 'Back' },
  { url: '/c.webp', alt: 'Detail' },
];

beforeAll(() => {
  Element.prototype.scrollTo = vi.fn();
});

describe('ProductGallery', () => {
  it('shows thumbnails and a counter, and moves between photos', async () => {
    render(<ProductGallery images={images} name="Navy Suit" />);
    expect(screen.getByText('Photo 1 of 3')).toBeInTheDocument();
    const thumbs = screen.getByRole('group', { name: /choose a photo/i });
    await userEvent.click(within(thumbs).getByRole('button', { name: 'Photo 3 of 3' }));
    expect(screen.getByText('Photo 3 of 3')).toBeInTheDocument();
    expect(within(thumbs).getByRole('button', { name: 'Photo 3 of 3' })).toHaveAttribute(
      'aria-current',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Previous photo' }));
    expect(screen.getByText('Photo 2 of 3')).toBeInTheDocument();
  });

  it('opens a full-screen viewer that works with the keyboard and gives focus back', async () => {
    render(<ProductGallery images={images} name="Navy Suit" />);
    const open = screen.getByRole('button', { name: 'View photo 1 full screen' });
    await userEvent.click(open);
    const dialog = screen.getByRole('dialog', { name: /navy suit/i });
    expect(within(dialog).getByText('Photo 1 of 3')).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'ArrowRight' });
    expect(within(dialog).getByText('Photo 2 of 3')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Zoom in' }));
    expect(within(dialog).getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View photo 2 full screen' })).toHaveFocus();
  });

  it('keeps a single photo simple', () => {
    render(<ProductGallery images={[images[0]!]} name="Navy Suit" />);
    expect(screen.queryByRole('group', { name: /choose a photo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Next photo' })).not.toBeInTheDocument();
  });
});
