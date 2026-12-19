import { en } from './dictionaries/en';
import { sq } from './dictionaries/sq';
import { format, getDictionary } from './dictionaries';

type Tree = { [key: string]: string | Tree };

const flatten = (t: Tree, prefix = ''): Record<string, string> =>
  Object.entries(t).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('dictionaries', () => {
  const enFlat = flatten(en);
  const sqFlat = flatten(sq);

  it('Albanian translates every English key, and nothing extra', () => {
    expect(Object.keys(sqFlat).sort()).toEqual(Object.keys(enFlat).sort());
    for (const [key, value] of Object.entries(sqFlat)) {
      expect(value.trim(), key).not.toBe('');
    }
  });

  it('keeps the same {placeholders} in both languages', () => {
    for (const key of Object.keys(enFlat)) {
      expect(placeholders(sqFlat[key] ?? ''), key).toEqual(placeholders(enFlat[key] ?? ''));
    }
  });

  it('returns the dictionary for a locale', () => {
    expect(getDictionary('sq')).toBe(sq);
    expect(getDictionary('en')).toBe(en);
  });
});

describe('format', () => {
  it('fills placeholders', () => {
    expect(format('{count} products', { count: 3 })).toBe('3 products');
    expect(format('Results for “{q}”', { q: 'coat' })).toBe('Results for “coat”');
  });
});
