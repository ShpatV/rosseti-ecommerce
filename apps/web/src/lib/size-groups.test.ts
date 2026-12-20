import { groupSizes } from './size-groups';

const f = (...values: string[]) => values.map((value) => ({ value, count: 1 }));

describe('groupSizes', () => {
  it('splits letter and EU sizes and orders them like a size chart', () => {
    expect(groupSizes(f('XL', '50', 'S', '46', 'XXL', 'M', '48'))).toEqual([
      { kind: 'letter', sizes: f('S', 'M', 'XL', 'XXL') },
      { kind: 'numeric', sizes: f('46', '48', '50') },
    ]);
  });

  it('keeps odd sizes in their own group and drops empty groups', () => {
    expect(groupSizes(f('One size', '42.5', '41'))).toEqual([
      { kind: 'numeric', sizes: f('41', '42.5') },
      { kind: 'other', sizes: f('One size') },
    ]);
  });
});
