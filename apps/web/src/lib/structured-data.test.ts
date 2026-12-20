import {
  absoluteUrl,
  breadcrumbJsonLd,
  isFilteredListing,
  productJsonLd,
  serializeJsonLd,
  storeJsonLd,
  websiteJsonLd,
} from './structured-data';

const SITE = 'https://rosseti-ks.com';

const product = {
  id: 'p1',
  slug: 'navy-wool-suit',
  name: 'Navy Wool Suit',
  description: 'Half-canvas wool suit.',
  details: null,
  priceCents: 24900,
  category: { slug: 'suits', name: 'Suits' },
  images: [{ url: '/images/products/navy-wool-suit.webp', alt: 'Navy suit' }],
  variants: [
    {
      id: 'v1',
      sku: 'NWS-48-NAVY',
      size: '48',
      color: 'Navy',
      priceCents: 24900,
      available: true,
      lowStock: false,
    },
    {
      id: 'v2',
      sku: 'NWS-50-NAVY',
      size: '50',
      color: 'Navy',
      priceCents: 26900,
      available: false,
      lowStock: false,
    },
  ],
};

describe('structured data', () => {
  it('makes relative paths absolute and leaves full URLs alone', () => {
    expect(absoluteUrl(SITE, '/a.webp')).toBe(`${SITE}/a.webp`);
    expect(absoluteUrl(`${SITE}/`, '/a.webp')).toBe(`${SITE}/a.webp`);
    expect(absoluteUrl(SITE, 'https://cdn.example/a.webp')).toBe('https://cdn.example/a.webp');
  });

  it('describes a product with brand, absolute images and a price range across sizes', () => {
    const ld = productJsonLd(product, { siteUrl: SITE, url: `${SITE}/products/navy-wool-suit` });
    expect(ld).toMatchObject({
      '@type': 'Product',
      name: 'Navy Wool Suit',
      sku: 'NWS-48-NAVY',
      brand: { '@type': 'Brand', name: 'Rosseti' },
      category: 'Suits',
      color: 'Navy',
      image: [`${SITE}/images/products/navy-wool-suit.webp`],
      offers: {
        '@type': 'AggregateOffer',
        priceCurrency: 'EUR',
        lowPrice: '249.00',
        highPrice: '269.00',
        offerCount: 2,
        availability: 'https://schema.org/InStock',
        url: `${SITE}/products/navy-wool-suit`,
      },
    });
  });

  it('marks a product out of stock when no size is available', () => {
    const sold = {
      ...product,
      variants: product.variants.map((v) => ({ ...v, available: false })),
    };
    const ld = productJsonLd(sold, { siteUrl: SITE, url: SITE });
    expect(ld.offers.availability).toBe('https://schema.org/OutOfStock');
  });

  it('builds breadcrumbs with positions and absolute URLs', () => {
    expect(
      breadcrumbJsonLd(SITE, [
        { name: 'Home', path: '/' },
        { name: 'Suits', path: '/shop/suits' },
      ]),
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
        { '@type': 'ListItem', position: 2, name: 'Suits', item: `${SITE}/shop/suits` },
      ],
    });
  });

  it('describes the store from the admin shop profile', () => {
    const ld = storeJsonLd(SITE, {
      name: 'Rosseti',
      address: 'Albi Mall, Kati III',
      city: 'Prishtinë',
      phone: '+383 49 123 456',
      email: 'info@rosseti-ks.com',
      instagram: 'https://www.instagram.com/rosseti.ks/',
      facebook: null,
    });
    expect(ld).toMatchObject({
      '@type': 'ClothingStore',
      name: 'Rosseti',
      url: `${SITE}/`,
      telephone: '+383 49 123 456',
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Albi Mall, Kati III',
        addressLocality: 'Prishtinë',
        addressCountry: 'XK',
      },
      sameAs: ['https://www.instagram.com/rosseti.ks/'],
      currenciesAccepted: 'EUR',
    });
  });

  it('offers a site search box in the right language', () => {
    expect(websiteJsonLd(SITE, 'sq').potentialAction).toEqual({
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${SITE}/sq/shop?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    });
  });

  it('serializes safely inside a script tag', () => {
    expect(serializeJsonLd({ name: '</script><script>alert(1)</script>' })).not.toContain('<');
  });

  it('flags search and filtered listings so they are not indexed', () => {
    expect(isFilteredListing({})).toBe(false);
    expect(isFilteredListing({ page: '2' })).toBe(false);
    expect(isFilteredListing({ q: 'suit' })).toBe(true);
    expect(isFilteredListing({ size: '48' })).toBe(true);
    expect(isFilteredListing({ sort: 'price-asc' })).toBe(true);
  });
});
