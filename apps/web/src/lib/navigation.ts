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
  { href: '/admin/custom', label: 'Custom made' },
  { href: '/admin/inventory', label: 'Inventory' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/reviews', label: 'Reviews' },
  { href: '/admin/home', label: 'Homepage' },
  { href: '/admin/pages', label: 'Pages' },
  { href: '/admin/chatbot', label: 'Chat assistant' },
  { href: '/admin/promotions', label: 'Promotions' },
  { href: '/admin/loyalty', label: 'Loyalty' },
  { href: '/admin/analytics', label: 'Analytics' },
  { href: '/admin/interest', label: 'Most viewed' },
  { href: '/admin/settings', label: 'Settings' },
];

const pick = (...hrefs: string[]) => hrefs.map((h) => adminNav.find((i) => i.href === h)!);

/** The sidebar, grouped the way staff think about the work. */
export const adminNavGroups: { label: string; items: NavItem[] }[] = [
  { label: 'Overview', items: pick('/admin', '/admin/analytics', '/admin/interest') },
  { label: 'Catalog', items: pick('/admin/products', '/admin/categories', '/admin/inventory') },
  {
    label: 'Sales',
    items: pick(
      '/admin/orders',
      '/admin/custom',
      '/admin/customers',
      '/admin/reviews',
      '/admin/promotions',
      '/admin/loyalty',
    ),
  },
  { label: 'Content', items: pick('/admin/home', '/admin/pages', '/admin/chatbot') },
  { label: 'Store', items: pick('/admin/settings') },
];
