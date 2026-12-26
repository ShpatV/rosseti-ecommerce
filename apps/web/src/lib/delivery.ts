import { api } from './api';
import type { CheckoutOptions } from './checkout';

/** Delivery price and time for product pages, cached like the catalog. Null = leave it out. */
export const deliveryOptionsSafe = () =>
  api<CheckoutOptions>('/v1/settings/checkout', { next: { revalidate: 60 } } as RequestInit).catch(
    () => null,
  );
