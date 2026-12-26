import {
  keepPreviousData,
  QueryClient,
  useQuery,
  type QueryKey,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError } from './api';
import { adminApi, onAdminMutation } from './admin-api';

/**
 * Back-office data cache (TanStack Query). Every admin list and record is
 * cached by key: going back to a page shows it at once from the cache while a
 * fresh copy loads in the background, two components asking for the same data
 * share one request, and a save invalidates just the area it changed.
 */
const create = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000, // fresh for 30 s: tab hopping makes no requests
        gcTime: 10 * 60_000,
        refetchOnWindowFocus: true,
        // A 4xx will not fix itself; retry only network and server errors, once.
        retry: (count, err) => count < 1 && !(err instanceof ApiError && err.status < 500),
      },
    },
  });

let browserClient: QueryClient | undefined;

/** One client per browser tab; never shared between server requests. */
export function adminQueryClient(): QueryClient {
  if (typeof window === 'undefined') return create();
  return (browserClient ??= create());
}

/** Cache keys, grouped by area so a save can invalidate its whole area. */
export const adminKeys = {
  me: ['admin', 'me'] as const,
  alerts: ['admin', 'alerts'] as const,
  operations: ['admin', 'operations'] as const,
  sales: (range: string) => ['admin', 'sales', range] as const,
  interest: (range: string) => ['admin', 'interest', range] as const,
  products: (params: string) => ['admin', 'products', params] as const,
  product: (id: string) => ['admin', 'products', 'one', id] as const,
  categories: ['admin', 'categories'] as const,
  orders: (params: string) => ['admin', 'orders', params] as const,
  order: (id: string) => ['admin', 'orders', 'one', id] as const,
  custom: (params: string) => ['admin', 'custom', params] as const,
  customRequest: (id: string) => ['admin', 'custom', 'one', id] as const,
  customOptions: ['admin', 'custom', 'options'] as const,
  inventory: (params: string) => ['admin', 'inventory', params] as const,
  customers: (params: string) => ['admin', 'customers', params] as const,
  customer: (id: string) => ['admin', 'customers', 'one', id] as const,
  promotions: ['admin', 'promotions'] as const,
  reviews: (params: string) => ['admin', 'reviews', params] as const,
  loyalty: (params: string) => ['admin', 'loyalty', params] as const,
  pages: ['admin', 'pages'] as const,
  team: ['admin', 'team'] as const,
  home: ['admin', 'home'] as const,
  banners: ['admin', 'banners'] as const,
  assistantSettings: ['admin', 'assistant', 'settings'] as const,
  assistantAi: ['admin', 'assistant', 'ai'] as const,
  assistantAnswers: ['admin', 'assistant', 'answers'] as const,
  assistantMisses: ['admin', 'assistant', 'misses'] as const,
};

/** What each kind of save changes, by the first path segment after /v1/admin/. */
const CHANGES: Record<string, string[]> = {
  products: ['products', 'inventory', 'operations', 'alerts'],
  variants: ['inventory', 'products', 'operations', 'alerts'],
  inventory: ['inventory', 'products', 'operations', 'alerts'],
  categories: ['categories', 'products'],
  orders: ['orders', 'operations', 'sales', 'customers', 'loyalty', 'alerts', 'inventory'],
  'custom-made': ['custom', 'alerts'],
  customers: ['customers', 'loyalty'],
  promotions: ['promotions'],
  sales: ['products'],
  reviews: ['reviews'],
  loyalty: ['loyalty', 'promotions'],
  pages: ['pages'],
  staff: ['team'],
  home: ['home'],
  banners: ['banners'],
  assistant: ['assistant'],
  alerts: ['alerts'],
};

export const areasChangedBy = (path: string): string[] =>
  CHANGES[/^\/v1\/admin\/([a-z-]+)/.exec(path)?.[1] ?? ''] ?? [];

/** Mark an area stale after a save; whatever is on screen refetches. */
export const invalidateAdmin = (...areas: string[]) => invalidateAreas(areas, 'active');

function invalidateAreas(areas: string[], refetchType: 'active' | 'inactive') {
  return Promise.all(
    areas.map((a) => adminQueryClient().invalidateQueries({ queryKey: ['admin', a], refetchType })),
  );
}

/** useQuery bound to the admin client; keeps the previous result on screen while params change. */
export function useAdminQuery<T>(
  queryKey: QueryKey,
  queryFn: () => Promise<T>,
  options: Omit<UseQueryOptions<T>, 'queryKey' | 'queryFn'> = {},
) {
  return useQuery<T>(
    { queryKey, queryFn, placeholderData: keepPreviousData, ...options },
    adminQueryClient(),
  );
}

/** The value after it has stopped changing for `ms` (search boxes). */
export function useDebounced<T>(value: T, ms = 250): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    if (Object.is(value, debounced)) return;
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms, debounced]);
  return debounced;
}

/** Warm the cache for a sidebar destination on hover/focus, so the click is instant. */
export const adminPrefetch: Record<string, () => void> = {
  '/admin': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.operations,
      queryFn: adminApi.operations,
    });
  },
  '/admin/products': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.products(''),
      queryFn: () => adminApi.listProducts(new URLSearchParams()),
    });
  },
  '/admin/categories': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.categories,
      queryFn: adminApi.listCategories,
    });
  },
  '/admin/orders': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.orders('group=open'),
      queryFn: () => adminApi.listOrders(new URLSearchParams('group=open')),
    });
  },
  '/admin/inventory': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.inventory('filter=all'),
      queryFn: () => adminApi.listInventory(new URLSearchParams('filter=all')),
    });
  },
  '/admin/customers': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.customers('sort=recent&page=1'),
      queryFn: () => adminApi.listCustomers(new URLSearchParams('sort=recent&page=1')),
    });
  },
  '/admin/promotions': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.promotions,
      queryFn: adminApi.listPromotions,
    });
  },
  '/admin/pages': () => {
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.pages,
      queryFn: adminApi.listPages,
    });
  },
  '/admin/home': () => {
    void adminQueryClient().prefetchQuery({ queryKey: adminKeys.home, queryFn: adminApi.getHome });
    void adminQueryClient().prefetchQuery({
      queryKey: adminKeys.banners,
      queryFn: adminApi.listBanners,
    });
  },
};

// Every successful admin save marks the cached data it affects as stale, so no
// other screen shows old data after an edit. The screen that saved already shows
// the server's reply, so it is not fetched twice.
onAdminMutation((path) => {
  if (typeof window !== 'undefined') void invalidateAreas(areasChangedBy(path), 'inactive');
});
