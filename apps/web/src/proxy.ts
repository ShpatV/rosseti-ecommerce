import { NextResponse, type NextRequest } from 'next/server';
import { routeRequest } from '@/lib/proxy-rules';
import { LOCALE_COOKIE } from '@/i18n/config';

const STAFF_COOKIE = 'rks_session';
const CUSTOMER_COOKIE = 'rks_customer';

/**
 * Language routing and a UX-only login guard. Real authorization (JWT
 * signature, active staff, role) is enforced by the API.
 */
export function proxy(req: NextRequest) {
  const route = routeRequest(req.nextUrl.pathname, {
    staffSession: req.cookies.has(STAFF_COOKIE),
    customerSession: req.cookies.has(CUSTOMER_COOKIE),
    localeCookie: req.cookies.get(LOCALE_COOKIE)?.value,
  });
  if (route.type === 'next') return NextResponse.next();
  const url = new URL(route.to, req.url);
  if (!route.to.includes('?')) url.search = req.nextUrl.search;
  return route.type === 'redirect' ? NextResponse.redirect(url) : NextResponse.rewrite(url);
}

export const config = {
  // Pages only: skip Next internals, the API proxy and files with an extension.
  matcher: ['/((?!_next/|api/|.*\\.[\\w]+$).*)'],
};
