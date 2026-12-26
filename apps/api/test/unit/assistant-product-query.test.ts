import { describe, expect, it } from 'vitest';
import {
  parseProductQuery,
  widerCategory,
  type Vocabulary,
} from '../../src/modules/assistant/product-query.js';

const vocab: Vocabulary = {
  categories: [
    { slug: 'suits', name: 'Suits', nameSq: 'Kostume' },
    { slug: 'coats-jackets', name: 'Coats & Jackets', nameSq: 'Pallto & xhaketa' },
    { slug: 'knitwear', name: 'Knitwear', nameSq: 'Triko' },
    { slug: 'shirts', name: 'Shirts', nameSq: 'Këmisha' },
    { slug: 'shoes', name: 'Shoes', nameSq: 'Këpucë' },
  ],
  colors: ['Black', 'Navy', 'Light Blue', 'Burgundy', 'Charcoal', 'Grey', 'White', 'Camel'],
  sizes: ['46', '48', '50', '52', 'S', 'M', 'L', 'XL', '42', '43'],
};
const parse = (q: string) => parseProductQuery(q, vocab);

describe('parseProductQuery', () => {
  it('reads the example from the plan', () => {
    expect(parse('Kostum i zi 50')).toMatchObject({
      category: 'suits',
      colors: ['Black'],
      size: '50',
    });
  });

  it.each([
    ['black suit size 50', { category: 'suits', colors: ['Black'], size: '50' }],
    ['A keni këmisha të bardha XL?', { category: 'shirts', colors: ['White'], size: 'XL' }],
    ['kepuce nr 43 te zeza', { category: 'shoes', colors: ['Black'], size: '43' }],
    ['kemishe masa m', { category: 'shirts', size: 'M' }],
    ['blue suits', { category: 'suits', colors: ['Navy', 'Light Blue'] }],
    ['navy suits', { category: 'suits', colors: ['Navy'] }],
    ['xhaketa bordo', { category: 'coats-jackets', colors: ['Burgundy'] }],
  ])('%s', (q, expected) => expect(parse(q)).toMatchObject(expected));

  it.each([
    ['kostum nën 200 euro', { max: 20000 }],
    ['suits under €250', { max: 25000 }],
    ['kostume deri ne 300', { max: 30000 }],
    ['kostume nga 100 deri 200 euro', { min: 10000, max: 20000 }],
    ['kostume 100-200 euro', { min: 10000, max: 20000 }],
    ['shirts over 40 eur', { min: 4000 }],
    ['kostum 150 euro', { max: 15000 }],
  ])('reads the price in "%s"', (q, expected) => {
    const p = parse(q)!;
    expect({ min: p.min, max: p.max }).toEqual({ min: undefined, max: undefined, ...expected });
    expect(p.size).toBeUndefined();
  });

  it.each(['find me tshirt', 'find me a t-shirt', 'T shirts', 'maica te zeza', 'a keni maicë'])(
    'knows "%s" is not a dress shirt',
    (q) => {
      const p = parse(q)!;
      expect(p.names).toContain('t-shirt');
      expect(p.category).toBeUndefined();
      expect(widerCategory(p.names!, vocab)).toBe('knitwear');
    },
  );

  it('uses a T-shirt category once the shop has one, and keeps shirts apart', () => {
    const more = {
      ...vocab,
      categories: [{ slug: 't-shirts', name: 'T-Shirts', nameSq: 'Maica' }, ...vocab.categories],
    };
    expect(parseProductQuery('black t-shirt', more)?.category).toBe('t-shirts');
    expect(parseProductQuery('maica', more)?.category).toBe('t-shirts');
    expect(parseProductQuery('black shirt', more)?.category).toBe('shirts');
  });

  it('offers the cheapest first when asked', () => {
    expect(parse('kostumi më i lirë')).toMatchObject({ category: 'suits', cheapest: true });
  });

  it('keeps a garment that is not a category as words to look for in names', () => {
    expect(parse('do you have a tuxedo?')).toMatchObject({
      names: expect.arrayContaining(['tuxedo']),
    });
    expect(parse('smoking')?.names).toContain('tuxedo');
  });

  it('remembers a colour or size the shop does not have', () => {
    expect(parse('kostum i gjelbër')).toMatchObject({ category: 'suits', missingColor: true });
    expect(parse('kostum 62')).toMatchObject({ category: 'suits', size: '62' });
  });

  it('takes the garment named first, and an occasion only when none is named', () => {
    expect(parse('kepuce per kostum')?.category).not.toBe('suits');
    expect(parse('kemishe per dasem')?.category).toBe('shirts');
    expect(parse('diçka elegante për dasmë')?.category).toBe('suits');
  });

  it('does not take a body height or weight for a size', () => {
    // The wedding itself means suits.
    expect(parse('Kam dasmë të shtunën, jam 1.85 dhe 90 kg, çka më sugjeron?')).toEqual({
      category: 'suits',
      colors: [],
    });
    expect(parse('jam 50 kg')).toBeNull();
  });

  it.each(['Sa kushton dërgesa?', 'where are you?', 'faleminderit', 'A m’a sjellni neser?'])(
    'sees no product in "%s"',
    (q) => expect(parse(q)).toBeNull(),
  );
});
