import { en } from '@/i18n/dictionaries/en';
import { quickFilters } from './quick-filters';

const facets = {
  sizes: [
    { value: 'S', count: 2 },
    { value: 'M', count: 9 },
    { value: 'L', count: 9 },
    { value: 'XL', count: 8 },
    { value: '42', count: 1 },
  ],
  colors: [],
  priceCents: { min: 4500, max: 28900 },
};

describe('quickFilters', () => {
  it('offers new arrivals, prices inside the range and the most stocked sizes in shopper order', () => {
    expect(quickFilters(facets, en)).toEqual([
      { href: '/shop?sort=newest', label: 'New arrivals' },
      { href: '/shop?max=10000', label: 'Under €100' },
      { href: '/shop?min=20000', label: '€200 and up' },
      { href: '/shop?size=M', label: 'Size M' },
      { href: '/shop?size=L', label: 'Size L' },
      { href: '/shop?size=XL', label: 'Size XL' },
    ]);
  });

  it('never links to an empty result', () => {
    const none = { sizes: [], colors: [], priceCents: { min: 12000, max: 15000 } };
    expect(quickFilters(none, en).map((f) => f.href)).toEqual(['/shop?sort=newest']);
    const empty = { sizes: [], colors: [], priceCents: { min: null, max: null } };
    expect(quickFilters(empty, en)).toEqual([]);
  });
});
