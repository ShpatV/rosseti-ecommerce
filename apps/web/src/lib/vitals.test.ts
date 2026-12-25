import { pageTemplate, vitalBeacon } from './vitals';

describe('web vitals', () => {
  it('maps URLs in both languages to page templates', () => {
    expect(pageTemplate('/')).toBe('/');
    expect(pageTemplate('/sq')).toBe('/');
    expect(pageTemplate('/shop')).toBe('/shop');
    expect(pageTemplate('/sq/shop/suits')).toBe('/shop/[category]');
    expect(pageTemplate('/products/navy-wool-suit')).toBe('/products/[slug]');
    expect(pageTemplate('/account/orders/123')).toBe('/account');
    expect(pageTemplate('/checkout/confirmation')).toBe('/checkout');
    expect(pageTemplate('/pages/delivery')).toBe('/pages/[slug]');
    expect(pageTemplate('/sq/custom/request/secret-key')).toBe('/custom');
    expect(pageTemplate('/wishlist')).toBe('other');
  });

  it('builds the beacon only for the five Core Web Vitals', () => {
    expect(vitalBeacon({ name: 'LCP', value: 1234.56, rating: 'good' }, '/sq/products/x')).toEqual({
      name: 'LCP',
      value: 1234.56,
      rating: 'good',
      page: '/products/[slug]',
    });
    expect(vitalBeacon({ name: 'Next.js-hydration', value: 10, rating: 'good' }, '/')).toBeNull();
  });
});
