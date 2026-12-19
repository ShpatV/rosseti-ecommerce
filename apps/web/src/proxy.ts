import { NextResponse, type NextRequest } from 'next/server';
import { loginRedirectFor } from '@/lib/proxy-rules';

const SESSION_COOKIE = 'rks_session';

/**
 * UX guard only: sends signed-out visitors to the right login page. Real
 * authorization (JWT signature, active staff, role) is enforced by the API.
 */
export function proxy(req: NextRequest) {
  const target = loginRedirectFor(req.nextUrl.pathname, req.cookies.has(SESSION_COOKIE));
  return target ? NextResponse.redirect(new URL(target, req.url)) : NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/account/:path*'] };
