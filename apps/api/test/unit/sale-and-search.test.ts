import { describe, expect, it } from 'vitest';
import { priceNow } from '../../src/modules/catalog/sale.js';
import { fold, searchTerms } from '../../src/modules/catalog/search.js';

const at = (iso: string) => new Date(iso);
const suit = {
  priceCents: 24900,
  salePriceCents: 19920,
  saleStartsAt: at('2027-01-01T00:00:00Z'),
  saleEndsAt: at('2027-02-01T00:00:00Z'),
};
const during = at('2027-01-15T12:00:00Z');

describe('priceNow', () => {
  it('charges the sale price between the two dates and remembers the regular one', () => {
    expect(priceNow(suit, null, during)).toEqual({ priceCents: 19920, wasPriceCents: 24900 });
  });
  it('charges the regular price before the start and from the end on', () => {
    for (const now of [at('2026-12-31T23:59:59Z'), suit.saleEndsAt]) {
      expect(priceNow(suit, null, now)).toEqual({ priceCents: 24900, wasPriceCents: null });
    }
  });
  it('runs without limit when no dates are set', () => {
    const open = { ...suit, saleStartsAt: null, saleEndsAt: null };
    expect(priceNow(open, null, during).priceCents).toBe(19920);
  });
  it('takes the same share off a size with its own price', () => {
    expect(priceNow(suit, 30000, during)).toEqual({ priceCents: 24000, wasPriceCents: 30000 });
  });
});

describe('searchTerms', () => {
  it('folds diacritics', () => expect(fold('KËMISHË çizme')).toBe('kemishe cizme'));
  it('knows everyday names for clothes the shop calls something else', () => {
    expect(searchTerms('bluzë')[0]!.patterns).toContain('% triko%');
    expect(searchTerms('sako')[0]!.patterns).toContain('% xhaket%');
  });

  it('makes one term per meaningful word', () => {
    expect(searchTerms('kostum i zi')).toEqual([
      { patterns: ['% kostum%'], fuzzy: 'kostum' },
      { patterns: ['% zi %', '% black%'], fuzzy: null },
    ]);
  });
  it('never lets LIKE wildcards through', () => {
    expect(searchTerms('100%_\\')).toEqual([{ patterns: ['% 100%'], fuzzy: null }]);
  });
  it('gives nothing for punctuation only', () => expect(searchTerms('%%%')).toEqual([]));
});
