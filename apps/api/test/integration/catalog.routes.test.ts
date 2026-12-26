import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { FastifyInstance } from 'fastify';
import { createAdminPrisma, createTestPrisma, resetDatabase } from '../helpers/db.js';
import { buildTestApp } from '../helpers/app.js';

const prisma = createTestPrisma();
const admin = createAdminPrisma();

let order = 0;
async function product(opts: {
  slug: string;
  name: string;
  sq?: { nameSq?: string; descriptionSq?: string; detailsSq?: string };
  priceCents: number;
  categoryId?: string;
  status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  variants: { size: string; color: string; stockQty: number; priceCents?: number }[];
  images?: string[];
}) {
  order += 1;
  return admin.product.create({
    data: {
      slug: opts.slug,
      name: opts.name,
      ...opts.sq,
      priceCents: opts.priceCents,
      status: opts.status ?? 'ACTIVE',
      categoryId: opts.categoryId ?? null,
      // Deterministic "newest" ordering.
      createdAt: new Date(Date.UTC(2026, 0, 1, 0, order)),
      variants: {
        create: opts.variants.map((v) => ({ ...v, sku: `${opts.slug}-${v.size}-${v.color}` })),
      },
      images: {
        create: (opts.images ?? []).map((url, position) => ({ url, alt: opts.name, position })),
      },
    },
  });
}

describe('catalog API', () => {
  let app: FastifyInstance;
  let tops: { id: string };
  let tees: { id: string };
  let dresses: { id: string };

  beforeAll(async () => {
    app = await buildTestApp(prisma);
  });

  beforeEach(async () => {
    await resetDatabase(admin);
    order = 0;
    tops = await admin.category.create({
      data: { slug: 'tops', name: 'Tops', sortOrder: 1, imageUrl: 'https://cdn.example/tops.jpg' },
    });
    tees = await admin.category.create({
      data: { slug: 'tees', name: 'T-shirts', nameSq: 'Bluza', parentId: tops.id },
    });
    dresses = await admin.category.create({
      data: { slug: 'dresses', name: 'Dresses', sortOrder: 2 },
    });

    await product({
      slug: 'basic-tee',
      name: 'Basic Tee',
      sq: { nameSq: 'Bluzë bazë', descriptionSq: 'Pambuk i butë.', detailsSq: '- 100% pambuk' },
      priceCents: 1500,
      categoryId: tees.id,
      variants: [
        { size: 'S', color: 'Black', stockQty: 5 },
        { size: 'M', color: 'Black', stockQty: 0 },
        { size: 'M', color: 'White', stockQty: 3 },
      ],
      images: ['https://cdn.example/basic-1.webp', 'https://cdn.example/basic-2.webp'],
    });
    await product({
      slug: 'oversized-tee',
      name: 'Oversized Tee',
      priceCents: 2500,
      categoryId: tees.id,
      variants: [{ size: 'L', color: 'Black', stockQty: 2 }],
    });
    await product({
      slug: 'linen-dress',
      name: 'Linen Dress',
      priceCents: 4900,
      categoryId: dresses.id,
      variants: [{ size: 'M', color: 'Beige', stockQty: 0 }],
    });
    await product({
      slug: 'secret-draft',
      name: 'Secret Draft Tee',
      priceCents: 100,
      categoryId: tees.id,
      status: 'DRAFT',
      variants: [{ size: 'M', color: 'Black', stockQty: 10 }],
    });
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
    await admin.$disconnect();
  });

  const list = (qs = '') => request(app.server).get(`/v1/products${qs}`);
  const slugs = (res: request.Response) =>
    (res.body.items as { slug: string }[]).map((i) => i.slug);

  describe('GET /v1/products', () => {
    it('lists only ACTIVE products, newest first, with paging info', async () => {
      const res = await list();

      expect(res.status).toBe(200);
      expect(slugs(res)).toEqual(['linen-dress', 'oversized-tee', 'basic-tee']);
      expect(res.body).toMatchObject({ page: 1, pageSize: 24, total: 3 });
    });

    it('returns card data: price, first image, stock flag, sizes and colors', async () => {
      const res = await list();
      const basic = res.body.items.find((i: { slug: string }) => i.slug === 'basic-tee');

      expect(basic).toMatchObject({
        name: 'Basic Tee',
        nameSq: 'Bluzë bazë',
        priceCents: 1500,
        imageUrl: 'https://cdn.example/basic-1.webp',
        hoverImageUrl: 'https://cdn.example/basic-2.webp',
        inStock: true,
        sizes: ['S', 'M'],
        colors: ['Black', 'White'],
        category: { slug: 'tees', name: 'T-shirts', nameSq: 'Bluza' },
      });
      const dress = res.body.items.find((i: { slug: string }) => i.slug === 'linen-dress');
      expect(dress.inStock).toBe(false);
      expect(dress.imageUrl).toBeNull();
      expect(dress.hoverImageUrl).toBeNull();
    });

    it('never exposes exact stock quantities publicly', async () => {
      const res = await list();

      expect(JSON.stringify(res.body)).not.toContain('stockQty');
    });

    it('filters by category, including its subcategories', async () => {
      expect(slugs(await list('?category=tees'))).toEqual(['oversized-tee', 'basic-tee']);
      expect(slugs(await list('?category=tops'))).toEqual(['oversized-tee', 'basic-tee']);
      expect(slugs(await list('?category=dresses'))).toEqual(['linen-dress']);
    });

    it('filters by size and color on the same variant', async () => {
      // A product matches only if ONE variant has both the size and the color.
      expect(slugs(await list('?size=L'))).toEqual(['oversized-tee']);
      expect(slugs(await list('?color=White'))).toEqual(['basic-tee']);
      expect(slugs(await list('?size=S&color=White'))).toEqual([]);
      expect(slugs(await list('?size=S&size=L'))).toEqual(['oversized-tee', 'basic-tee']);
    });

    it('can hide sold-out products', async () => {
      expect(slugs(await list('?inStock=true'))).toEqual(['oversized-tee', 'basic-tee']);
    });

    it('only counts in-stock variants when combining inStock with size/color', async () => {
      // Basic Tee's M/Black variant is sold out, but M/White is not.
      expect(slugs(await list('?inStock=true&size=M&color=Black'))).toEqual([]);
      expect(slugs(await list('?inStock=true&size=M'))).toEqual(['basic-tee']);
    });

    it('filters by price range in cents (inclusive)', async () => {
      expect(slugs(await list('?min=1500&max=2500'))).toEqual(['oversized-tee', 'basic-tee']);
      expect(slugs(await list('?min=3000'))).toEqual(['linen-dress']);
    });

    it('searches by name, case-insensitively', async () => {
      expect(slugs(await list('?q=TEE'))).toEqual(['oversized-tee', 'basic-tee']);
      expect(slugs(await list('?q=linen'))).toEqual(['linen-dress']);
      expect(slugs(await list('?q=secret'))).toEqual([]);
    });

    it('also finds products by their Albanian name', async () => {
      expect(slugs(await list('?q=BAZË'))).toEqual(['basic-tee']);
    });

    it('treats search input as text, not SQL or LIKE patterns', async () => {
      expect((await list(`?q=${encodeURIComponent("' OR 1=1 --")}`)).body.items).toEqual([]);
      expect((await list('?q=%25')).body.items).toEqual([]);
      expect((await list('?q=_')).body.items).toEqual([]);
    });

    it('sorts by price', async () => {
      expect(slugs(await list('?sort=price-asc'))).toEqual([
        'basic-tee',
        'oversized-tee',
        'linen-dress',
      ]);
      expect(slugs(await list('?sort=price-desc'))).toEqual([
        'linen-dress',
        'oversized-tee',
        'basic-tee',
      ]);
    });

    it('paginates', async () => {
      const page2 = await list('?pageSize=2&page=2');

      expect(slugs(page2)).toEqual(['basic-tee']);
      expect(page2.body).toMatchObject({ page: 2, pageSize: 2, total: 3, totalPages: 2 });
    });

    it('returns size and color facets for the filter panel, in shopper order', async () => {
      const res = await list('?category=tees');

      expect(res.body.facets).toEqual({
        sizes: [
          { value: 'S', count: 1 },
          { value: 'M', count: 1 },
          { value: 'L', count: 1 },
        ],
        colors: [
          { value: 'Black', count: 2 },
          { value: 'White', count: 1 },
        ],
        priceCents: { min: 1500, max: 2500 },
        sale: null,
      });
    });

    it('counts each facet with the other filters applied, but not its own', async () => {
      const counts = async (qs: string) => {
        const { sizes, colors } = (await list(qs)).body.facets as Record<
          'sizes' | 'colors',
          { value: string; count: number }[]
        >;
        const flat = (f: typeof sizes) => f.map((x) => `${x.value}:${x.count}`).join(' ');
        return [flat(sizes), flat(colors)];
      };

      expect(await counts('')).toEqual(['S:1 M:2 L:1', 'Beige:1 Black:2 White:1']);
      // Price applies to both; options nothing matches stay listed with 0.
      expect(await counts('?min=2000')).toEqual(['S:0 M:1 L:1', 'Beige:1 Black:1 White:0']);
      // A chosen size narrows colours, while other sizes can still be added.
      expect(await counts('?size=S')).toEqual(['S:1 M:2 L:1', 'Beige:0 Black:1 White:0']);
      // Size and colour must meet on one variant, as in the product list.
      expect(await counts('?color=White')).toEqual(['S:0 M:1 L:0', 'Beige:1 Black:2 White:1']);
      expect(await counts('?inStock=true&max=2000&color=Black')).toEqual([
        'S:1 M:0 L:0',
        'Black:1 White:1',
      ]);
    });

    it('is cacheable at the CDN', async () => {
      const res = await list();

      expect(res.headers['cache-control']).toBe(
        'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
      );
    });

    it('returns 400 for invalid filters', async () => {
      const res = await list('?pageSize=1000');

      expect(res.status).toBe(400);
      expect(res.body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /v1/products/:slug', () => {
    it('returns the product with ordered images and variant availability', async () => {
      const res = await request(app.server).get('/v1/products/basic-tee');

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        slug: 'basic-tee',
        name: 'Basic Tee',
        nameSq: 'Bluzë bazë',
        descriptionSq: 'Pambuk i butë.',
        detailsSq: '- 100% pambuk',
        priceCents: 1500,
        category: { slug: 'tees', name: 'T-shirts', nameSq: 'Bluza' },
        images: [
          { url: 'https://cdn.example/basic-1.webp', alt: 'Basic Tee' },
          { url: 'https://cdn.example/basic-2.webp', alt: 'Basic Tee' },
        ],
      });
      expect(res.body.variants).toEqual([
        expect.objectContaining({ size: 'S', color: 'Black', available: true, lowStock: false }),
        expect.objectContaining({ size: 'M', color: 'Black', available: false, lowStock: false }),
        expect.objectContaining({ size: 'M', color: 'White', available: true, lowStock: true }),
      ]);
      expect(res.body.variants[0]).toHaveProperty('id');
      expect(res.body.variants[0]).toHaveProperty('priceCents', 1500);
      expect(JSON.stringify(res.body)).not.toContain('stockQty');
    });

    it('returns 404 for drafts and unknown slugs', async () => {
      expect((await request(app.server).get('/v1/products/secret-draft')).status).toBe(404);
      expect((await request(app.server).get('/v1/products/nope')).status).toBe(404);
    });
  });

  describe('GET /v1/categories', () => {
    it('returns the category tree in display order', async () => {
      const res = await request(app.server).get('/v1/categories');

      expect(res.status).toBe(200);
      expect(res.body).toEqual([
        {
          slug: 'tops',
          name: 'Tops',
          nameSq: null,
          imageUrl: 'https://cdn.example/tops.jpg',
          // Live products only (not the draft), sub-categories included.
          productCount: 2,
          children: [
            {
              slug: 'tees',
              name: 'T-shirts',
              nameSq: 'Bluza',
              imageUrl: null,
              productCount: 2,
              children: [],
            },
          ],
        },
        {
          slug: 'dresses',
          name: 'Dresses',
          nameSq: null,
          imageUrl: null,
          productCount: 1,
          children: [],
        },
      ]);
    });
  });
});
