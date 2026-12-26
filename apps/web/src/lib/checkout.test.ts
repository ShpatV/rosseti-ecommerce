import { emptyCart, cartReducer } from './cart';
import { applyQuote, validateCheckoutForm, type Quote } from './checkout';

const item = { variantId: 'v1', name: 'Old name', size: 'M', color: 'Black', priceCents: 2000 };

const quote = (over: Partial<Quote> = {}): Quote => ({
  lines: [
    {
      variantId: 'v1',
      slug: 'navy-suit',
      name: 'Navy Suit',
      size: 'M',
      color: 'Black',
      imageUrl: '/suit.jpg',
      quantity: 1,
      unitPriceCents: 2500,
      available: true,
      lowStock: false,
    },
  ],
  unavailable: [],
  subtotalCents: 2500,
  discountCents: 0,
  deliveryCents: 0,
  totalCents: 2500,
  promotion: null,
  promotionError: null,
  ...over,
});

describe('applyQuote', () => {
  it('updates prices and names from the server and reports what changed', () => {
    const cart = cartReducer(emptyCart, { type: 'add', item, quantity: 1 });

    const { cart: next, notices } = applyQuote(cart, quote());

    expect(next.lines[0]).toMatchObject({ name: 'Navy Suit', priceCents: 2500, slug: 'navy-suit' });
    expect(next.subtotalCents).toBe(2500);
    expect(notices).toEqual({ priceChanged: ['v1'], soldOut: [], removed: [] });
  });

  it('keeps the Albanian name from the server and names removed items in the page language', () => {
    let cart = cartReducer(emptyCart, { type: 'add', item, quantity: 1 });
    cart = cartReducer(cart, {
      type: 'add',
      item: { ...item, variantId: 'v2', name: 'Gone', nameSq: 'Iku' },
      quantity: 1,
    });
    const q = quote({ unavailable: ['v2'] });
    q.lines[0] = { ...q.lines[0]!, nameSq: 'Kostum blu' };

    const { cart: next, notices } = applyQuote(cart, q, 'sq');

    expect(next.lines[0]).toMatchObject({ name: 'Navy Suit', nameSq: 'Kostum blu' });
    expect(notices.removed).toEqual(['Iku']);
  });

  it('drops items that are no longer for sale and flags sold-out ones', () => {
    let cart = cartReducer(emptyCart, { type: 'add', item, quantity: 1 });
    cart = cartReducer(cart, {
      type: 'add',
      item: { ...item, variantId: 'v2', name: 'Gone' },
      quantity: 1,
    });
    const q = quote({ unavailable: ['v2'] });
    q.lines[0] = { ...q.lines[0]!, unitPriceCents: 2000, available: false };

    const { cart: next, notices } = applyQuote(cart, q);

    expect(next.lines.map((l) => l.variantId)).toEqual(['v1']);
    expect(notices).toEqual({ priceChanged: [], soldOut: ['v1'], removed: ['Gone'] });
  });
});

describe('validateCheckoutForm', () => {
  const valid = {
    name: 'Arta Krasniqi',
    phone: '+383 44 123 456',
    email: '',
    address: 'Rr. Nëna Terezë 10',
    city: 'Prishtinë',
    paymentMethod: 'COD' as const,
  };

  it('accepts a complete form and leaves email optional', () => {
    expect(validateCheckoutForm(valid)).toEqual({});
  });

  it('flags the same problems the API rejects', () => {
    expect(
      validateCheckoutForm({ ...valid, name: ' ', phone: '12ab', email: 'nope', city: '' }),
    ).toEqual({ name: 'required', phone: 'phone', email: 'email', city: 'required' });
  });
});
