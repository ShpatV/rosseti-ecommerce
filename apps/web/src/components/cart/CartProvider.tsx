'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { cartCount, cartReducer, emptyCart, type Cart, type CartItem } from '@/lib/cart';

export const CART_STORAGE_KEY = 'rks_cart_v1';

interface CartContextValue {
  cart: Cart;
  count: number;
  /** False until the bag has been read from storage (avoids an empty-bag flash). */
  ready: boolean;
  replace: (cart: Cart) => void;
  add: (item: CartItem, quantity: number) => void;
  setQuantity: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function load(): Cart {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Cart) : null;
    return parsed && Array.isArray(parsed.lines) ? parsed : emptyCart;
  } catch {
    return emptyCart;
  }
}

/** The bag lives in the browser (no server session, no Redis). */
export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, dispatch] = useReducer(cartReducer, emptyCart);
  const hydrated = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    dispatch({ type: 'replace', cart: load() });
    hydrated.current = true;
    setReady(true);
  }, []);

  useEffect(() => {
    if (hydrated.current) localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  const add = useCallback(
    (item: CartItem, quantity: number) => dispatch({ type: 'add', item, quantity }),
    [],
  );
  const setQuantity = useCallback(
    (variantId: string, quantity: number) => dispatch({ type: 'setQuantity', variantId, quantity }),
    [],
  );
  const remove = useCallback((variantId: string) => dispatch({ type: 'remove', variantId }), []);
  const clear = useCallback(() => dispatch({ type: 'clear' }), []);
  const replace = useCallback((next: Cart) => dispatch({ type: 'replace', cart: next }), []);

  const value = useMemo(
    () => ({ cart, count: cartCount(cart), ready, add, setQuantity, remove, clear, replace }),
    [cart, ready, add, setQuantity, remove, clear, replace],
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside <CartProvider>');
  return ctx;
}
