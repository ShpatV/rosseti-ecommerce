import { describe, expect, it } from 'vitest';
import type { CategoryNode } from './catalog';
import { localizeCategory, localizeTree } from './category-names';

const tree: CategoryNode[] = [
  {
    slug: 'suits',
    name: 'Suits',
    nameSq: 'Kostume',
    imageUrl: null,
    children: [{ slug: 'tux', name: 'Tuxedos', nameSq: null, imageUrl: null, children: [] }],
  },
];

describe('category names', () => {
  it('uses the Albanian name under /sq, keeping English elsewhere', () => {
    expect(localizeTree(tree, 'sq')[0]!.name).toBe('Kostume');
    expect(localizeTree(tree, 'en')[0]!.name).toBe('Suits');
  });

  it('falls back to English when no Albanian name is set, at every level', () => {
    expect(localizeTree(tree, 'sq')[0]!.children[0]!.name).toBe('Tuxedos');
  });

  it('localizes a single category and passes null through', () => {
    expect(localizeCategory({ slug: 'suits', name: 'Suits', nameSq: 'Kostume' }, 'sq')).toEqual({
      slug: 'suits',
      name: 'Kostume',
      nameSq: 'Kostume',
    });
    expect(localizeCategory(null, 'sq')).toBeNull();
  });

  it('treats a blank Albanian name as missing', () => {
    expect(localizeCategory({ slug: 's', name: 'Shoes', nameSq: '  ' }, 'sq')!.name).toBe('Shoes');
  });
});
