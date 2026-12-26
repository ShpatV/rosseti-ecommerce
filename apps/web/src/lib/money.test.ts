import { formatPrice, oneDecimal } from './money';

describe('formatPrice', () => {
  it('formats euro cents for Kosovo shoppers', () => {
    expect(formatPrice(2490)).toBe('24,90 €');
  });

  it('formats whole euros without losing the cents', () => {
    expect(formatPrice(5000)).toBe('50,00 €');
  });

  it('groups thousands', () => {
    expect(formatPrice(123456)).toBe('1.234,56 €');
  });
});

describe('oneDecimal', () => {
  it('uses the decimal mark of the language', () => {
    expect(oneDecimal(5, 'en')).toBe('5.0');
    expect(oneDecimal(4.66, 'sq')).toBe('4,7');
  });
});
