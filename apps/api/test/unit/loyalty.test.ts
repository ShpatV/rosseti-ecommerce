import { describe, expect, it } from 'vitest';
import { generateRewardCode, phoneKey } from '../../src/modules/loyalty/loyalty.schemas.js';

describe('phoneKey', () => {
  it('gives one key for the same Kosovo number however it is typed', () => {
    for (const typed of ['+383 44 123 456', '0038344123456', '044 123 456', '+38344123456']) {
      expect(phoneKey(typed)).toBe('38344123456');
    }
  });

  it('keeps foreign numbers as their digits', () => {
    expect(phoneKey('+49 151 2345 6789')).toBe('4915123456789');
    expect(phoneKey('0049 151 2345 6789')).toBe('4915123456789');
  });
});

describe('generateRewardCode', () => {
  it('makes unguessable codes without look-alike characters', () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateRewardCode()));
    expect(codes.size).toBe(500);
    for (const c of codes) expect(c).toMatch(/^ROS-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/);
  });
});
