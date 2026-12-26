import { centsToInput, parsePriceInput, percentOff, slugify, toLocalInput } from './admin-forms';

describe('parsePriceInput', () => {
  it.each([
    ['24,90', 2490],
    ['24.90', 2490],
    ['24', 2400],
    [' 1.234,50 ', 123450],
    ['0,5', 50],
  ])('parses %s as %i cents', (input, cents) => {
    expect(parsePriceInput(input)).toBe(cents);
  });

  it.each(['', 'abc', '-5', '12,345', '1e3'])('rejects %s', (input) => {
    expect(parsePriceInput(input)).toBeNull();
  });
});

describe('centsToInput', () => {
  it('formats cents for an editable field', () => {
    expect(centsToInput(2490)).toBe('24,90');
  });
});

describe('percentOff', () => {
  it('rounds in the shopper’s favour', () => {
    expect(percentOff(24900, 20)).toBe(19920);
    expect(percentOff(999, 33)).toBe(669);
  });
});

describe('toLocalInput', () => {
  it('gives a value a datetime-local input can hold and read back', () => {
    const iso = '2026-12-26T14:05:00.000Z';
    expect(toLocalInput(iso)).toMatch(/^2026-12-2\dT\d\d:\d5$/);
    expect(new Date(toLocalInput(iso)).toISOString()).toBe(iso);
    expect(toLocalInput(null)).toBe('');
  });
});

describe('slugify', () => {
  it('makes URL-safe slugs, including Albanian letters', () => {
    expect(slugify('Fustan Mëndafshi – Çantë!')).toBe('fustan-mendafshi-cante');
    expect(slugify('  Oversized   Tee  ')).toBe('oversized-tee');
  });
});
