import { formatOrderDate, safeNext } from './account';

describe('safeNext', () => {
  it('only follows same-site paths after sign-in', () => {
    expect(safeNext('/sq/account/orders', '/account')).toBe('/sq/account/orders');
    expect(safeNext('https://evil.example', '/account')).toBe('/account');
    expect(safeNext('//evil.example', '/account')).toBe('/account');
    expect(safeNext('/\\evil.example', '/account')).toBe('/account');
    expect(safeNext(null, '/sq/account')).toBe('/sq/account');
  });
});

describe('formatOrderDate', () => {
  it('uses Albanian month names without relying on the browser', () => {
    expect(formatOrderDate('2026-12-19T10:00:00Z', 'sq')).toBe('19 dhj 2026');
    expect(formatOrderDate('2026-06-03T10:00:00Z', 'en')).toBe('3 Jun 2026');
  });

  it('counts the day in Kosovo time', () => {
    expect(formatOrderDate('2026-12-31T23:30:00Z', 'en')).toBe('1 Jan 2027');
  });
});
