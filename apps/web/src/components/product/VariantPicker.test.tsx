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
  it('asks for what is missing before adding to the bag: the color, then the size', async () => {
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={vi.fn()} />);

    await userEvent.click(screen.getByRole('radio', { name: 'S' }));
    expect(screen.getByRole('button', { name: 'Select a color' })).toBeDisabled();
    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));
    expect(screen.getByRole('button', { name: 'Select a size' })).toBeDisabled();
  });

  it('marks sold-out sizes for the chosen color and offers an email when back', async () => {
    const fetchMock = vi.fn((_u: string, _i?: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 202 })),
    );
    vi.stubGlobal('fetch', fetchMock);
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={vi.fn()} />);

    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));
    await userEvent.click(screen.getByRole('radio', { name: /M.*sold out/i }));

    expect(screen.queryByRole('button', { name: /add to bag/i })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Email me when it’s back' }));
    expect(screen.getByText('Enter a valid email address')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Your email'), 'arta@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me when it’s back' }));

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Done. We will email arta@example.com when M is back.',
    );
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toContain('/v1/stock-alerts');
    expect(JSON.parse(String(init!.body))).toEqual({
      variantId: 'v2',
      email: 'arta@example.com',
      locale: 'en',
    });

    // Back to an available size: the bag button returns.
    await userEvent.click(screen.getByRole('radio', { name: /^S$/ }));
    expect(screen.getByRole('button', { name: /add to bag/i })).toBeEnabled();
    vi.unstubAllGlobals();
  });

  it('says when the size came back in the meantime', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(new Response(JSON.stringify({ code: 'IN_STOCK' }), { status: 409 })),
      ),
    );
    render(<VariantPicker variants={variants} basePriceCents={1500} onAdd={vi.fn()} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Black' }));
    await userEvent.click(screen.getByRole('radio', { name: /M.*sold out/i }));
    await userEvent.type(screen.getByLabelText('Your email'), 'arta@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'Email me when it’s back' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Good news: this size is back. Refresh the page to add it.',
    );
    vi.unstubAllGlobals();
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
