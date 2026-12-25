import { useSyncExternalStore } from 'react';
import { hasConsent } from './consent';

const SLUG = /^[a-z0-9-]{1,150}$/;
const EMPTY: string[] = [];

/**
 * A list of product slugs kept in this browser (no account needed), newest first.
 * Works with useSyncExternalStore and follows changes made in other tabs.
 */
function slugList(key: string, max: number) {
  let cache: string[] | null = null;
  const listeners = new Set<() => void>();

  function read(): string[] {
    if (typeof window === 'undefined') return EMPTY;
    try {
      const raw: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(raw)
        ? raw.filter((s): s is string => typeof s === 'string' && SLUG.test(s)).slice(0, max)
        : [];
    } catch {
      return [];
    }
  }

  function get(): string[] {
    cache ??= read();
    return cache;
  }

  function write(next: string[]) {
    cache = next.slice(0, max);
    try {
      localStorage.setItem(key, JSON.stringify(cache));
    } catch {
      // Private mode or full storage: keep the list for this page view.
    }
    listeners.forEach((l) => l());
  }

  function onStorage(e: StorageEvent) {
    if (e.key !== key) return;
    cache = read();
    listeners.forEach((l) => l());
  }

  return {
    get,
    has: (slug: string) => get().includes(slug),
    /** Puts the slug first (moving it if it is already there). */
    add: (slug: string) => write([slug, ...get().filter((s) => s !== slug)]),
    remove: (slug: string) => write(get().filter((s) => s !== slug)),
    toggle(slug: string) {
      if (get().includes(slug)) this.remove(slug);
      else this.add(slug);
    },
    /** Keeps only these slugs, in the current order. */
    keep: (slugs: string[]) => write(get().filter((s) => slugs.includes(s))),
    clear: () => write([]),
    subscribe(listener: () => void) {
      if (listeners.size === 0 && typeof window !== 'undefined') {
        window.addEventListener('storage', onStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== 'undefined') {
          window.removeEventListener('storage', onStorage);
        }
      };
    },
    /** Forget the in-memory copy (tests, and after storage is changed by hand). */
    reset() {
      cache = null;
    },
  };
}

export type SlugList = ReturnType<typeof slugList>;

export const WISHLIST = slugList('rks_wishlist', 50);
export const RECENT = slugList('rks_recent', 8);

/**
 * Viewing history, newest first; empty unless the shopper allowed personal
 * suggestions. It stays in this browser, so it works without an account.
 */
export function useRecent(): string[] {
  const list = useSlugList(RECENT);
  return list.length && hasConsent('marketing') ? list : EMPTY;
}

/** The list, re-rendering on change; empty during server rendering. */
export function useSlugList(list: SlugList): string[] {
  return useSyncExternalStore(list.subscribe, list.get, () => EMPTY);
}
