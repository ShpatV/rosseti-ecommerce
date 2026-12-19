import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'rks_session';

/**
 * UX guard only: sends signed-out visitors to /login. Real authorization
 * (JWT signature + role) is always enforced by the API, never here.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.has(SESSION_COOKIE)) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/account/:path*'] };
