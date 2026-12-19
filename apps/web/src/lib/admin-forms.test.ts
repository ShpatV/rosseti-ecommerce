import { centsToInput, parsePriceInput, slugify } from './admin-forms';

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

describe('slugify', () => {
  it('makes URL-safe slugs, including Albanian letters', () => {
    expect(slugify('Fustan Mëndafshi – Çantë!')).toBe('fustan-mendafshi-cante');
    expect(slugify('  Oversized   Tee  ')).toBe('oversized-tee');
  });
});
