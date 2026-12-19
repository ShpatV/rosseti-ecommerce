import { compactEuros, deltaPercent, niceTicks, presetRange, shopToday } from './reports';

describe('report helpers', () => {
  it('makes clean axis ticks that cover the maximum', () => {
    expect(niceTicks(0)).toEqual([0, 1]);
    expect(niceTicks(870)).toEqual([0, 200, 400, 600, 800, 1000]);
    expect(niceTicks(45_000)).toEqual([0, 10_000, 20_000, 30_000, 40_000, 50_000]);
  });

  it('writes euro amounts compactly for axes and tiles', () => {
    expect(compactEuros(0)).toBe('0 €');
    expect(compactEuros(95_000)).toBe('950 €');
    expect(compactEuros(1_250_000)).toBe('12,5K €');
    expect(compactEuros(420_000_000)).toBe('4,2M €');
  });

  it('compares with the previous period', () => {
    expect(deltaPercent(150, 100)).toBe(50);
    expect(deltaPercent(50, 100)).toBe(-50);
    expect(deltaPercent(10, 0)).toBeNull();
  });

  it('builds date ranges ending today in shop time', () => {
    const now = new Date('2026-12-19T23:30:00Z'); // 00:30 on 20 Dec in Prishtina
    expect(shopToday(now)).toBe('2026-12-20');
    expect(presetRange('7d', now)).toEqual({ from: '2026-12-14', to: '2026-12-20' });
    expect(presetRange('30d', now)).toEqual({ from: '2026-11-21', to: '2026-12-20' });
  });
});
