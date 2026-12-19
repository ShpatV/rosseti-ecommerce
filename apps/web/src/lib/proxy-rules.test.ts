import { loginRedirectFor } from './proxy-rules';

describe('loginRedirectFor', () => {
  it('sends signed-out admin visitors to the admin login', () => {
    expect(loginRedirectFor('/admin/products', false)).toBe(
      '/admin/login?next=%2Fadmin%2Fproducts',
    );
  });

  it('sends signed-out account visitors to the customer login', () => {
    expect(loginRedirectFor('/account/orders', false)).toBe('/login?next=%2Faccount%2Forders');
  });

  it('never redirects the login page itself or signed-in visitors', () => {
    expect(loginRedirectFor('/admin/login', false)).toBeNull();
    expect(loginRedirectFor('/admin/products', true)).toBeNull();
  });
});
