/** Must match MAX_QTY_PER_LINE in the API's checkout validation. */
export const MAX_QTY_PER_ITEM = 10;

export interface CartItem {
  variantId: string;
  name: string;
  /** Albanian name for /sq; the bag keeps both so switching language just works. */
  nameSq?: string | null;
  size: string;
  color: string;
  priceCents: number;
  /** The regular price while on sale. */
  wasPriceCents?: number | null;
  imageUrl?: string;
  /** For linking back to the product page from the bag. */
  slug?: string;
}

export interface CartLine extends CartItem {
  quantity: number;
}

export interface Cart {
  lines: CartLine[];
  subtotalCents: number;
}

export type CartAction =
  | { type: 'add'; item: CartItem; quantity: number }
  | { type: 'setQuantity'; variantId: string; quantity: number }
  | { type: 'remove'; variantId: string }
  | { type: 'replace'; cart: Cart }
  | { type: 'clear' };

export const emptyCart: Cart = { lines: [], subtotalCents: 0 };

const clamp = (q: number) => Math.max(0, Math.min(MAX_QTY_PER_ITEM, Math.floor(q)));

const withTotals = (lines: CartLine[]): Cart => ({
  lines,
  subtotalCents: lines.reduce((sum, l) => sum + l.priceCents * l.quantity, 0),
});

/**
 * Pure cart logic (no Redis, no server session): the cart lives in the browser.
 * Prices shown here are for display only; the API re-prices and checks stock
 * at checkout.
 */
export function cartReducer(cart: Cart, action: CartAction): Cart {
  switch (action.type) {
    case 'add': {
      const existing = cart.lines.find((l) => l.variantId === action.item.variantId);
      const lines = existing
        ? cart.lines.map((l) =>
            l === existing ? { ...l, quantity: clamp(l.quantity + action.quantity) } : l,
          )
        : [...cart.lines, { ...action.item, quantity: clamp(action.quantity) }];
      return withTotals(lines.filter((l) => l.quantity > 0));
    }
    case 'setQuantity':
      return withTotals(
        cart.lines
          .map((l) =>
            l.variantId === action.variantId ? { ...l, quantity: clamp(action.quantity) } : l,
          )
          .filter((l) => l.quantity > 0),
      );
    case 'remove':
      return withTotals(cart.lines.filter((l) => l.variantId !== action.variantId));
    case 'replace':
      // Re-validate: stored data may be stale or tampered with.
      return action.cart.lines.reduce(
        (c, l) => cartReducer(c, { type: 'add', item: l, quantity: l.quantity }),
        emptyCart,
      );
    case 'clear':
      return emptyCart;
  }
}

export const cartCount = (cart: Cart) => cart.lines.reduce((n, l) => n + l.quantity, 0);
