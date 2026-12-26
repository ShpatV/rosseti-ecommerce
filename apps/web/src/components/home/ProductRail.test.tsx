import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ProductRail } from './ProductRail';

const products = Array.from({ length: 8 }, (_, i) => ({
  id: `p${i}`,
  slug: `piece-${i}`,
  name: `Piece ${i}`,
  priceCents: 10_00,
  imageUrl: null,
  hoverImageUrl: null,
  inStock: true,
  colors: [],
})) as unknown as Parameters<typeof ProductRail>[0]['products'];

/** jsdom has no layout: give the row a width, a longer content and a position. */
function layout(rail: HTMLElement, { width = 1000, content = 2000, left = 0 } = {}) {
  Object.defineProperty(rail, 'clientWidth', { configurable: true, value: width });
  Object.defineProperty(rail, 'scrollWidth', { configurable: true, value: content });
  Object.defineProperty(rail, 'scrollLeft', { configurable: true, value: left });
  fireEvent.scroll(rail);
}

describe('ProductRail', () => {
  it('slides a full row with the arrows and stops at both ends', async () => {
    render(<ProductRail title="New in" href="/shop" products={products} />);
    const rail = screen.getByRole('list', { name: 'New in' });
    const scrollBy = vi.fn();
    rail.scrollBy = scrollBy as never;
    layout(rail);

    const back = screen.getByRole('button', { name: 'Previous products' });
    const next = screen.getByRole('button', { name: 'Next products' });
    expect(back).toBeDisabled();
    await userEvent.click(next);
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 1000 }));

    layout(rail, { left: 1000 });
    expect(next).toBeDisabled();
    await userEvent.click(back);
    expect(scrollBy).toHaveBeenLastCalledWith(expect.objectContaining({ left: -1000 }));
  });

  it('shows no arrows when every product already fits', () => {
    render(<ProductRail title="New in" href="/shop" products={products.slice(0, 3)} />);
    layout(screen.getByRole('list', { name: 'New in' }), { content: 1000 });
    expect(screen.queryByRole('button', { name: 'Next products' })).not.toBeInTheDocument();
  });

  it('never moves its cards down, which would make the row scroll up and down', () => {
    render(<ProductRail title="New in" href="/shop" products={products} />);
    for (const card of screen.getAllByRole('listitem')) {
      expect(card).toHaveAttribute('data-reveal', 'fade');
    }
  });

  it('names the arrows in Albanian', () => {
    render(<ProductRail title="Të rejat" href="/shop" products={products} locale="sq" />);
    layout(screen.getByRole('list', { name: 'Të rejat' }));
    expect(screen.getByRole('button', { name: 'Produktet e tjera' })).toBeInTheDocument();
  });
});
