import { describe, expect, it } from 'vitest';
import { listProductsQuerySchema, sortSizes } from '../../src/modules/catalog/catalog.schemas.js';

describe('listProductsQuerySchema', () => {
  it('accepts single and repeated size/color params', () => {
    const q = listProductsQuerySchema.parse({ size: 'M', color: ['Black', 'White'] });

    expect(q.size).toEqual(['M']);
    expect(q.color).toEqual(['Black', 'White']);
  });

  it('applies defaults', () => {
    expect(listProductsQuerySchema.parse({})).toMatchObject({
      sort: 'newest',
      page: 1,
      pageSize: 24,
      size: [],
      color: [],
    });
  });

  it('caps the page size so nobody can dump the catalog in one call', () => {
    expect(listProductsQuerySchema.safeParse({ pageSize: '500' }).success).toBe(false);
  });

  it('rejects an inverted price range', () => {
    expect(listProductsQuerySchema.safeParse({ min: '5000', max: '1000' }).success).toBe(false);
  });

  it('rejects unknown sort values and unknown params', () => {
    expect(listProductsQuerySchema.safeParse({ sort: 'id; drop' }).success).toBe(false);
    expect(listProductsQuerySchema.safeParse({ admin: 'true' }).success).toBe(false);
  });
});

describe('sortSizes', () => {
  it('orders apparel sizes the way shoppers expect, then the rest alphabetically', () => {
    expect(sortSizes(['XL', 'S', '42', 'M', 'XS', 'L', 'XXL', '38', 'One size'])).toEqual([
      'XS',
      'S',
      'M',
      'L',
      'XL',
      'XXL',
      '38',
      '42',
      'One size',
    ]);
  });
});
