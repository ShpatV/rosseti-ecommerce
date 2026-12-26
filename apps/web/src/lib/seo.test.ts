import { buildRobots, buildSitemap } from './seo';

const SITE = 'https://rosseti-ks.com';

describe('buildSitemap', () => {
  const map = buildSitemap(SITE, {
    products: ['navy-wool-suit', 'camel-overcoat'],
    categories: [{ slug: 'suits', children: [{ slug: 'tuxedos', children: [] }] }],
  });

  it('lists home, shop, every category and every product once, at the English address', () => {
    expect(map.map((e) => e.url)).toEqual([
      `${SITE}/`,
      `${SITE}/shop`,
      `${SITE}/shop/suits`,
      `${SITE}/shop/tuxedos`,
      `${SITE}/products/navy-wool-suit`,
      `${SITE}/products/camel-overcoat`,
    ]);
  });

  it('gives each page its Albanian and default alternates', () => {
    expect(map[4]!.alternates!.languages).toEqual({
      en: `${SITE}/products/navy-wool-suit`,
      sq: `${SITE}/sq/products/navy-wool-suit`,
      'x-default': `${SITE}/products/navy-wool-suit`,
    });
    expect(map[0]!.alternates!.languages).toMatchObject({ sq: `${SITE}/sq` });
  });

  it('adds the published info pages after the products', () => {
    const m = buildSitemap(SITE, { products: [], categories: [], pages: ['delivery', 'returns'] });
    expect(m.map((e) => e.url).slice(-2)).toEqual([
      `${SITE}/pages/delivery`,
      `${SITE}/pages/returns`,
    ]);
    expect(m.at(-1)!.changeFrequency).toBe('monthly');
  });

  it('lists the custom-made section only while it is open', () => {
    const urls = (custom: boolean) =>
      buildSitemap(SITE, { products: [], categories: [], custom }).map((e) => e.url);
    expect(urls(true)).toContain(`${SITE}/custom`);
    expect(urls(false)).not.toContain(`${SITE}/custom`);
  });

  it('encodes unusual slugs and tolerates a trailing slash on the site URL', () => {
    const m = buildSitemap(`${SITE}/`, { products: ['këmishë'], categories: [] });
    expect(m.at(-1)!.url).toBe(`${SITE}/products/k%C3%ABmish%C3%AB`);
  });
});

describe('buildSitemap images', () => {
  it('attaches the main photo to each product as an absolute URL', () => {
    const m = buildSitemap(SITE, {
      products: [{ slug: 'navy-wool-suit', image: '/images/products/navy-wool-suit.webp' }],
      categories: [],
    });
    expect(m.at(-1)!.images).toEqual([`${SITE}/images/products/navy-wool-suit.webp`]);
    expect(m[0]!.images).toBeUndefined();
  });
});

describe('buildRobots', () => {
  it('keeps private and per-visitor pages out of search in both languages', () => {
    const r = buildRobots(SITE);
    const rule = Array.isArray(r.rules) ? r.rules[0]! : r.rules;
    expect(rule.allow).toBe('/');
    for (const path of [
      '/admin',
      '/account',
      '/sq/account',
      '/cart',
      '/sq/cart',
      '/checkout',
      '/sq/checkout',
      '/login',
      '/sq/login',
      '/custom/request',
      '/sq/custom/request',
    ]) {
      expect(rule.disallow).toContain(path);
    }
    expect(r.sitemap).toBe(`${SITE}/sitemap.xml`);
  });
});
