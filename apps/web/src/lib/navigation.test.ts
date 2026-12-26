import { adminNav, adminNavGroups, storefrontNav } from './navigation';

describe('navigation', () => {
  it('gives the admin a home for every back-office feature', () => {
    expect(adminNav.map((i) => i.href)).toEqual([
      '/admin',
      '/admin/products',
      '/admin/categories',
      '/admin/orders',
      '/admin/custom',
      '/admin/inventory',
      '/admin/customers',
      '/admin/reviews',
      '/admin/home',
      '/admin/pages',
      '/admin/chatbot',
      '/admin/promotions',
      '/admin/loyalty',
      '/admin/analytics',
      '/admin/interest',
      '/admin/settings',
    ]);
  });

  it('groups the admin menu so every page appears exactly once', () => {
    expect(adminNavGroups.map((g) => g.label)).toEqual([
      'Overview',
      'Catalog',
      'Sales',
      'Content',
      'Store',
    ]);
    const hrefs = adminNavGroups.flatMap((g) => g.items.map((i) => i.href));
    expect([...hrefs].sort()).toEqual(adminNav.map((i) => i.href).sort());
  });

  it('keeps the storefront menu short for mobile shoppers', () => {
    expect(storefrontNav.length).toBeLessThanOrEqual(5);
  });
});
