import { cartReducer, cartCount, emptyCart, MAX_QTY_PER_ITEM } from './cart';

const item = {
  variantId: 'v1',
  name: 'Oversized Tee',
  size: 'M',
  color: 'Black',
  priceCents: 2490,
};

describe('cartReducer', () => {
  it('adds an item and merges repeat adds of the same variant', () => {
    let cart = cartReducer(emptyCart, { type: 'add', item, quantity: 1 });
    cart = cartReducer(cart, { type: 'add', item, quantity: 2 });

    expect(cart.lines).toHaveLength(1);
    expect(cart.lines[0]?.quantity).toBe(3);
    expect(cartCount(cart)).toBe(3);
  });

  it('caps quantity to the same limit the API enforces', () => {
    const cart = cartReducer(emptyCart, { type: 'add', item, quantity: 99 });

    expect(cart.lines[0]?.quantity).toBe(MAX_QTY_PER_ITEM);
  });

  it('removes a line when quantity is set to 0', () => {
    let cart = cartReducer(emptyCart, { type: 'add', item, quantity: 1 });
    cart = cartReducer(cart, { type: 'setQuantity', variantId: 'v1', quantity: 0 });

    expect(cart.lines).toEqual([]);
  });

  it('computes the subtotal in cents', () => {
    const cart = cartReducer(emptyCart, { type: 'add', item, quantity: 2 });

    expect(cart.subtotalCents).toBe(4980);
  });

  it('replaces the whole cart (hydration is idempotent)', () => {
    const stored = cartReducer(emptyCart, { type: 'add', item, quantity: 2 });
    let cart = cartReducer(emptyCart, { type: 'replace', cart: stored });
    cart = cartReducer(cart, { type: 'replace', cart: stored });

    expect(cart.lines[0]?.quantity).toBe(2);
    expect(cart.subtotalCents).toBe(4980);
  });
});
