import { alternatesFor, localizePath, stripLocale } from './paths';

describe('localizePath', () => {
  it('keeps English at the clean URL', () => {
    expect(localizePath('/shop/suits', 'en')).toBe('/shop/suits');
    expect(localizePath('/', 'en')).toBe('/');
  });

  it('prefixes Albanian with /sq', () => {
    expect(localizePath('/shop/suits?size=M', 'sq')).toBe('/sq/shop/suits?size=M');
    expect(localizePath('/', 'sq')).toBe('/sq');
    expect(localizePath('/?q=coat', 'sq')).toBe('/sq?q=coat');
  });

  it('leaves external links, anchors and already-localized paths alone', () => {
    expect(localizePath('https://www.instagram.com/rosseti.ks/', 'sq')).toBe(
      'https://www.instagram.com/rosseti.ks/',
    );
    expect(localizePath('//evil.example', 'sq')).toBe('//evil.example');
    expect(localizePath('#main', 'sq')).toBe('#main');
    expect(localizePath('/sq/shop', 'sq')).toBe('/sq/shop');
  });
});

describe('stripLocale', () => {
  it('reads the locale from the first segment', () => {
    expect(stripLocale('/sq/shop')).toEqual({ locale: 'sq', path: '/shop' });
    expect(stripLocale('/sq')).toEqual({ locale: 'sq', path: '/' });
    expect(stripLocale('/en/cart')).toEqual({ locale: 'en', path: '/cart' });
  });

  it('treats unprefixed paths as English and does not match look-alikes', () => {
    expect(stripLocale('/shop')).toEqual({ locale: 'en', path: '/shop' });
    expect(stripLocale('/sqa')).toEqual({ locale: 'en', path: '/sqa' });
  });
});

describe('alternatesFor', () => {
  it('gives a canonical per language plus hreflang links', () => {
    expect(alternatesFor('/shop', 'sq')).toEqual({
      canonical: '/sq/shop',
      languages: { en: '/shop', sq: '/sq/shop', 'x-default': '/shop' },
    });
  });
});
