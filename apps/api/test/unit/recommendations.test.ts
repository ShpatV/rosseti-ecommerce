import { describe, expect, it } from 'vitest';
import { mixCategories } from '../../src/modules/catalog/recommendations.js';

const rows = (category: string, n: number, score: number) =>
  Array.from({ length: n }, (_, i) => ({ id: `${category}-${i}`, categoryId: category, score }));

describe('mixCategories', () => {
  it('keeps the favourite category in front and leaves room for others', () => {
    const picked = mixCategories([...rows('shirts', 10, 5), ...rows('shoes', 5, 1)], 8);
    expect(picked).toEqual([
      'shirts-0',
      'shirts-1',
      'shirts-2',
      'shoes-0',
      'shirts-3',
      'shirts-4',
      'shirts-5',
      'shoes-1',
    ]);
  });

  it('fills up from whatever is left when a category is small', () => {
    expect(mixCategories([...rows('shirts', 2, 5), ...rows('shoes', 5, 1)], 5)).toEqual([
      'shirts-0',
      'shirts-1',
      'shoes-0',
      'shoes-1',
      'shoes-2',
    ]);
    expect(mixCategories(rows('shirts', 6, 5), 5)).toHaveLength(5);
    expect(mixCategories([], 8)).toEqual([]);
  });
});
