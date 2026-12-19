import { parseCatalogFilters, toSearchParams } from './filters';

describe('parseCatalogFilters', () => {
  it('reads sizes, colors, price range, sort and search from the URL', () => {
    const filters = parseCatalogFilters(
      new URLSearchParams('size=M&size=L&color=black&min=1000&max=5000&sort=price-asc&q=tee'),
    );

    expect(filters).toEqual({
      sizes: ['M', 'L'],
      colors: ['black'],
      minPriceCents: 1000,
      maxPriceCents: 5000,
      sort: 'price-asc',
      q: 'tee',
      page: 1,
    });
  });

  it('falls back to safe defaults for junk input', () => {
    const filters = parseCatalogFilters(
      new URLSearchParams('min=abc&max=-5&sort=drop-table&page=0&q=' + 'x'.repeat(500)),
    );

    expect(filters.minPriceCents).toBeUndefined();
    expect(filters.maxPriceCents).toBeUndefined();
    expect(filters.sort).toBe('newest');
    expect(filters.page).toBe(1);
    expect(filters.q?.length).toBeLessThanOrEqual(100);
  });

  it('round-trips through toSearchParams', () => {
    const qs = 'size=S&color=white&sort=price-desc&page=2';
    expect(toSearchParams(parseCatalogFilters(new URLSearchParams(qs))).toString()).toBe(qs);
  });
});
