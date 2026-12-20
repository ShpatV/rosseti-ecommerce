import { describe, expect, it } from 'vitest';
import type { CategoryNode } from './catalog';
import { localizeCard, localizeCategory, localizeProduct, localizeTree } from './localized';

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

describe('product copy', () => {
  const detail = {
    name: 'Navy Wool Suit',
    nameSq: 'Kostum leshi blu',
    description: 'Half-canvas.',
    descriptionSq: 'Gjysmë kanavacë.',
    details: '- 100% wool',
    detailsSq: null,
    category: { slug: 'suits', name: 'Suits', nameSq: 'Kostume' },
    images: [
      { url: 'a.webp', alt: 'Navy Wool Suit' },
      { url: 'b.webp', alt: 'Navy Wool Suit, back' },
    ],
  };

  it('uses Albanian name, description and category under /sq', () => {
    const p = localizeProduct(detail, 'sq');
    expect(p).toMatchObject({
      name: 'Kostum leshi blu',
      description: 'Gjysmë kanavacë.',
      category: { name: 'Kostume' },
    });
  });

  it('falls back to English for each empty Albanian field', () => {
    expect(localizeProduct(detail, 'sq').details).toBe('- 100% wool');
  });

  it('swaps image alt text that is just the English name', () => {
    const p = localizeProduct(detail, 'sq');
    expect(p.images.map((i) => i.alt)).toEqual(['Kostum leshi blu', 'Navy Wool Suit, back']);
  });

  it('leaves English pages untouched', () => {
    expect(localizeProduct(detail, 'en')).toEqual(detail);
  });

  it('localizes a card', () => {
    const card = { name: 'Navy Wool Suit', nameSq: 'Kostum leshi blu', category: null };
    expect(localizeCard(card, 'sq').name).toBe('Kostum leshi blu');
    expect(localizeCard({ ...card, nameSq: null }, 'sq').name).toBe('Navy Wool Suit');
  });
});
