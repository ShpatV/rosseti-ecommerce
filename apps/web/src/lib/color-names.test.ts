import { colorName } from './color-names';

describe('colorName', () => {
  it('translates known colours on the Albanian site only', () => {
    expect(colorName('Navy', 'sq')).toBe('Blu marine');
    expect(colorName('light  BLUE', 'sq')).toBe('E kaltër');
    expect(colorName('Navy', 'en')).toBe('Navy');
  });
  it('translates each part of a two-colour name', () => {
    expect(colorName('Black / White', 'sq')).toBe('E zezë / E bardhë');
  });
  it('keeps names it does not know', () => {
    expect(colorName('Prince of Wales', 'sq')).toBe('Prince of Wales');
  });
});
