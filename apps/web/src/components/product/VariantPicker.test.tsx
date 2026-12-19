import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { VariantPicker } from './VariantPicker';

const variants = [
  {
    id: 'v1',
    sku: 'A',
    size: 'S',
    color: 'Black',
    priceCents: 1500,
    available: true,
    lowStock: false,
  },
  {
    id: 'v2',
    sku: 'B',
    size: 'M',
    color: 'Black',
    priceCents: 1500,
    available: false,
    lowStock: false,
  },
  {
    id: 'v3',
    sku: 'C',
    size: 'M',
    color: 'White',
    priceCents: 1700,
    available: true,
    lowStock: true,
  },
];

describe('VariantPicker', () => {
  it('asks for a size before adding to the bag', () => {
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={vi.fn()} />);

    expect(screen.getByRole('button', { name: /select a size/i })).toBeDisabled();
  });

  it('marks sold-out sizes for the chosen color', async () => {
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={vi.fn()} />);

    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));

    expect(screen.getByRole('radio', { name: /M.*sold out/i })).toBeDisabled();
    expect(screen.getByRole('radio', { name: /^S$/ })).toBeEnabled();
  });

  it('shows a low-stock hint and the variant price, then adds the variant', async () => {
    const onAdd = vi.fn();
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={onAdd} />);

    await userEvent.click(screen.getByRole('radio', { name: 'White' }));
    await userEvent.click(screen.getByRole('radio', { name: /^M$/ }));

    expect(screen.getByText(/only a few left/i)).toBeInTheDocument();
    expect(screen.getByText('17,00 €')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /add to bag/i }));
    expect(onAdd).toHaveBeenCalledWith(variants[2]);
  });
});
