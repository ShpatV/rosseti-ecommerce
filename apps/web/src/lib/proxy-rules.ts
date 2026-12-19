/** Where to send a visitor without a session cookie, or null to let them through. */
export function loginRedirectFor(pathname: string, hasSession: boolean): string | null {
  if (hasSession || pathname === '/admin/login') return null;
  const login = pathname.startsWith('/admin') ? '/admin/login' : '/login';
  return `${login}?next=${encodeURIComponent(pathname)}`;
}
