import { lastDay, salePercent } from './sale';

describe('salePercent', () => {
  it('is the whole percent off', () => expect(salePercent(19920, 24900)).toBe(20));
  it('never promises more than the price gives', () => expect(salePercent(6700, 10000)).toBe(33));
  it('rounds down', () => expect(salePercent(8005, 10000)).toBe(19));
  it('is empty without a real reduction', () => {
    expect(salePercent(100, null)).toBeNull();
    expect(salePercent(100, 100)).toBeNull();
    expect(salePercent(9999, 10000)).toBeNull();
  });
});

describe('lastDay', () => {
  it('counts midnight as the end of the day before, in Kosovo time', () => {
    expect(lastDay('2027-01-31T23:00:00.000Z')).toBe('31.01.2027');
    expect(lastDay('2027-01-31T22:59:00.000Z')).toBe('31.01.2027');
    expect(lastDay('2027-02-01T09:00:00.000Z')).toBe('01.02.2027');
  });
});
