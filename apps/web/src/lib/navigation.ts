export interface NavItem {
  href: string;
  label: string;
}

export const storefrontNav: NavItem[] = [
  { href: '/shop', label: 'Shop' },
  { href: '/shop?sort=newest', label: 'New in' },
  { href: '/account', label: 'Account' },
  { href: '/cart', label: 'Cart' },
];

/** One entry per back-office feature area. */
export const adminNav: NavItem[] = [
  { href: '/admin', label: 'Dashboard' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/inventory', label: 'Inventory' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/banners', label: 'Banners' },
  { href: '/admin/pages', label: 'Pages' },
  { href: '/admin/promotions', label: 'Promotions' },
  { href: '/admin/loyalty', label: 'Loyalty' },
  { href: '/admin/analytics', label: 'Analytics' },
  { href: '/admin/settings', label: 'Settings' },
];
