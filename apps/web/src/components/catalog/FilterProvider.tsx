'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useContext, useOptimistic, useTransition } from 'react';
import { startNavigationProgress } from '@/components/layout/NavigationProgress';
import { toSearchParams, type CatalogFilters } from '@/lib/filters';

interface FilterState {
  filters: CatalogFilters;
  go: (next: CatalogFilters) => void;
  pending: boolean;
}
const FilterContext = createContext<FilterState | null>(null);

/**
 * The listing's filters, read from the URL by the page and changed through it.
 * `filters` is what the shopper has just chosen: it updates on the click,
 * before the new products arrive, so quick clicks add up instead of undoing
 * each other.
 */
export function FilterProvider({
  filters: current,
  children,
}: {
  filters: CatalogFilters;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [filters, setFilters] = useOptimistic(current);

  const go = (next: CatalogFilters) => {
    const qs = toSearchParams(next).toString();
    // Same URL: nothing to load, and a progress bar would wait for a change that never comes.
    if (qs === toSearchParams(filters).toString()) return;
    startNavigationProgress();
    startTransition(() => {
      setFilters(next);
      router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    });
  };
  return <FilterContext value={{ filters, go, pending }}>{children}</FilterContext>;
}

export function useFilters(): FilterState {
  const state = useContext(FilterContext);
  if (!state) throw new Error('useFilters needs a FilterProvider');
  return state;
}
