import { DEFAULT_HOME, normalizeHome } from './home';

describe('home layout', () => {
  it('keeps the saved order and drops unknown sections', () => {
    expect(
      normalizeHome({
        sections: [
          { key: 'PROMO', title: null },
          { key: 'HERO', title: null },
          { key: 'POPUP', title: 'x' },
        ],
      }),
    ).toEqual([
      { key: 'PROMO', title: null },
      { key: 'HERO', title: null },
    ]);
  });

  it('falls back to every section when the API is unreachable', () => {
    expect(normalizeHome(null)).toEqual(DEFAULT_HOME);
    expect(DEFAULT_HOME.map((s) => s.key)).toEqual([
      'HERO',
      'CATEGORY_RIBBON',
      'SERVICES',
      'NEW_IN',
      'CATEGORY_TILES',
      'FEATURED',
      'PROMO',
    ]);
  });
});
