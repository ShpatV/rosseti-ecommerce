import { defaultLocale, isLocale } from '@/i18n/config';
import { localizePath, stripLocale } from '@/i18n/paths';

/** Where to send a visitor without a session cookie, or null to let them through. */
export function loginRedirectFor(pathname: string, hasSession: boolean): string | null {
  if (hasSession || pathname === '/admin/login') return null;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return `/admin/login?next=${encodeURIComponent(pathname)}`;
  }
  const { locale, path } = stripLocale(pathname);
  if (path !== '/account' && !path.startsWith('/account/')) return null;
  return `${localizePath('/login', locale)}?next=${encodeURIComponent(pathname)}`;
}

export type Route =
  { type: 'next' } | { type: 'redirect'; to: string } | { type: 'rewrite'; to: string };

/**
 * Language routing plus the signed-out guard. English lives at clean URLs
 * (internally rewritten to the `en` segment), Albanian under /sq, and /en/*
 * redirects to the clean URL so every page has exactly one address.
 */
export function routeRequest(
  pathname: string,
  visitor: { staffSession: boolean; customerSession: boolean; localeCookie?: string },
): Route {
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/');
  // Staff and shoppers have separate cookies; each area checks its own.
  const login = loginRedirectFor(
    pathname,
    isAdmin ? visitor.staffSession : visitor.customerSession,
  );
  if (login) return { type: 'redirect', to: login };
  if (isAdmin) return { type: 'next' };

  const segment = pathname.split('/')[1];
  if (segment === defaultLocale) {
    return { type: 'redirect', to: stripLocale(pathname).path };
  }
  if (isLocale(segment)) return { type: 'next' };

  if (isLocale(visitor.localeCookie) && visitor.localeCookie !== defaultLocale) {
    return { type: 'redirect', to: localizePath(pathname, visitor.localeCookie) };
  }
  return {
    type: 'rewrite',
    to: pathname === '/' ? `/${defaultLocale}` : `/${defaultLocale}${pathname}`,
  };
}
