import { swatchFor } from './swatches';

describe('swatchFor', () => {
  it('maps catalogue colour names regardless of case and spacing', () => {
    expect(swatchFor('Navy')).toBe('#1d2633');
    expect(swatchFor(' light blue ')).toBe('#a9c1dc');
    expect(swatchFor('Prince of Wales check')).toBeUndefined();
  });
});
