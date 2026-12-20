import { swatchBackground, swatchFor } from './swatches';

describe('swatchFor', () => {
  it('maps catalogue colour names regardless of case and spacing', () => {
    expect(swatchFor('Navy')).toBe('#1d2633');
    expect(swatchFor(' light blue ')).toBe('#a9c1dc');
    expect(swatchFor('Prince of Wales check')).toBeUndefined();
  });

  it('understands Albanian colour names', () => {
    expect(swatchFor('E zezë')).toBe(swatchFor('black'));
    expect(swatchFor('blu')).toBe(swatchFor('blue'));
    expect(swatchFor('Bordo')).toBe(swatchFor('burgundy'));
  });
});

describe('swatchBackground', () => {
  it('finds the colour inside a descriptive name', () => {
    expect(swatchBackground('Sky Blue')).toBe(swatchFor('sky blue'));
    expect(swatchBackground('Navy Pinstripe')).toBe('#1d2633');
    expect(swatchBackground('Charcoal Grey')).toBe(swatchFor('charcoal grey'));
  });

  it('splits two-colour names diagonally', () => {
    expect(swatchBackground('Black/White')).toBe(
      'linear-gradient(135deg, #1f1a17 50%, #fbf8f2 50%)',
    );
    expect(swatchBackground('Navy & Camel')).toContain('#a9825a');
  });

  it('returns undefined for names it cannot show', () => {
    expect(swatchBackground('Prince of Wales')).toBeUndefined();
  });
});
