import { adminNav, storefrontNav } from './navigation';

describe('navigation', () => {
  it('gives the admin a home for every back-office feature', () => {
    expect(adminNav.map((i) => i.href)).toEqual([
      '/admin',
      '/admin/products',
      '/admin/categories',
      '/admin/orders',
      '/admin/inventory',
      '/admin/customers',
      '/admin/banners',
      '/admin/pages',
      '/admin/promotions',
      '/admin/loyalty',
      '/admin/analytics',
      '/admin/settings',
    ]);
  });

  it('keeps the storefront menu short for mobile shoppers', () => {
    expect(storefrontNav.length).toBeLessThanOrEqual(5);
  });
});
