import { act, render, screen } from '@testing-library/react';
import { CartProvider, useCart, CART_STORAGE_KEY } from './CartProvider';

const item = { variantId: 'v1', name: 'Tee', size: 'M', color: 'Black', priceCents: 2000 };

function Probe() {
  const { cart, count, add } = useCart();
  return (
    <>
      <span data-testid="count">{count}</span>
      <span data-testid="subtotal">{cart.subtotalCents}</span>
      <button onClick={() => add(item, 1)}>add</button>
    </>
  );
}

describe('CartProvider', () => {
  beforeEach(() => localStorage.clear());

  it('adds items and persists the bag across reloads', async () => {
    const { unmount } = render(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );
    await act(async () => screen.getByText('add').click());
    expect(screen.getByTestId('count')).toHaveTextContent('1');
    expect(JSON.parse(localStorage.getItem(CART_STORAGE_KEY)!).lines).toHaveLength(1);
    unmount();

    render(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );
    expect(await screen.findByText('2000')).toBeInTheDocument();
  });

  it('ignores corrupted storage instead of crashing', () => {
    localStorage.setItem(CART_STORAGE_KEY, '{not json');

    render(
      <CartProvider>
        <Probe />
      </CartProvider>,
    );

    expect(screen.getByTestId('count')).toHaveTextContent('0');
  });
});
