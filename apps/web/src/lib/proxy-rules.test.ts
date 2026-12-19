import { loginRedirectFor, routeRequest } from './proxy-rules';

describe('loginRedirectFor', () => {
  it('sends signed-out admin visitors to the admin login', () => {
    expect(loginRedirectFor('/admin/products', false)).toBe(
      '/admin/login?next=%2Fadmin%2Fproducts',
    );
  });

  it('sends signed-out account visitors to the customer login', () => {
    expect(loginRedirectFor('/account/orders', false)).toBe('/login?next=%2Faccount%2Forders');
  });

  it('sends signed-out Albanian account visitors to the Albanian login', () => {
    expect(loginRedirectFor('/sq/account', false)).toBe('/sq/login?next=%2Fsq%2Faccount');
  });

  it('never redirects the login page itself or signed-in visitors', () => {
    expect(loginRedirectFor('/admin/login', false)).toBeNull();
    expect(loginRedirectFor('/admin/products', true)).toBeNull();
    expect(loginRedirectFor('/shop', false)).toBeNull();
  });
});

describe('routeRequest', () => {
  const visitor = { staffSession: false, customerSession: false };

  it('serves English pages at clean URLs by rewriting to the en segment', () => {
    expect(routeRequest('/', visitor)).toEqual({ type: 'rewrite', to: '/en' });
    expect(routeRequest('/shop/suits', visitor)).toEqual({
      type: 'rewrite',
      to: '/en/shop/suits',
    });
  });

  it('serves Albanian pages under /sq as they are', () => {
    expect(routeRequest('/sq', visitor)).toEqual({ type: 'next' });
    expect(routeRequest('/sq/shop', visitor)).toEqual({ type: 'next' });
  });

  it('redirects /en URLs to the clean English URL, so each page has one address', () => {
    expect(routeRequest('/en/shop', visitor)).toEqual({ type: 'redirect', to: '/shop' });
    expect(routeRequest('/en', visitor)).toEqual({ type: 'redirect', to: '/' });
  });

  it('sends visitors who chose Albanian to the Albanian page', () => {
    expect(routeRequest('/shop', { ...visitor, localeCookie: 'sq' })).toEqual({
      type: 'redirect',
      to: '/sq/shop',
    });
    expect(routeRequest('/shop', { ...visitor, localeCookie: 'xx' })).toEqual({
      type: 'rewrite',
      to: '/en/shop',
    });
  });

  it('keeps the admin out of language routing but guarded', () => {
    expect(routeRequest('/admin/login', visitor)).toEqual({ type: 'next' });
    expect(routeRequest('/admin', visitor)).toEqual({
      type: 'redirect',
      to: '/admin/login?next=%2Fadmin',
    });
  });

  it('guards account pages in both languages', () => {
    expect(routeRequest('/account', visitor)).toEqual({
      type: 'redirect',
      to: '/login?next=%2Faccount',
    });
    expect(routeRequest('/sq/account/orders', visitor)).toEqual({
      type: 'redirect',
      to: '/sq/login?next=%2Fsq%2Faccount%2Forders',
    });
    expect(routeRequest('/account', { ...visitor, customerSession: true })).toEqual({
      type: 'rewrite',
      to: '/en/account',
    });
  });

  it('does not let a staff session open shopper pages, or the reverse', () => {
    expect(routeRequest('/account', { staffSession: true, customerSession: false })).toEqual({
      type: 'redirect',
      to: '/login?next=%2Faccount',
    });
    expect(routeRequest('/admin', { staffSession: false, customerSession: true })).toEqual({
      type: 'redirect',
      to: '/admin/login?next=%2Fadmin',
    });
  });
});
