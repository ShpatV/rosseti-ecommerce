import type { Prisma, PrismaClient } from '../../db/client.js';
import type { ScoredProduct } from './recommendations.js';
import type { ListProductsQuery } from './catalog.schemas.js';

/** Escape LIKE wildcards so user search text is matched literally. */
const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

const ORDER_BY: Record<ListProductsQuery['sort'], Prisma.ProductOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
  'price-asc': [{ priceCents: 'asc' }, { createdAt: 'desc' }],
  'price-desc': [{ priceCents: 'desc' }, { createdAt: 'desc' }],
};

/**
 * Read-only catalog queries. Every query is scoped to ACTIVE products and uses
 * the indexes declared in schema.prisma (status/category/createdAt, price,
 * size, color, trigram on name).
 */
const CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  nameSq: true,
  priceCents: true,
  category: { select: { slug: true, name: true, nameSq: true } },
  images: { select: { url: true }, orderBy: { position: 'asc' }, take: 2 },
  variants: { select: { size: true, color: true, stockQty: true } },
} satisfies Prisma.ProductSelect;

export class CatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /** The category and its direct children (null = unknown slug). */
  async categoryScope(slug: string): Promise<string[] | null> {
    const category = await this.prisma.category.findUnique({
      where: { slug },
      select: { id: true, children: { select: { id: true } } },
    });
    return category ? [category.id, ...category.children.map((c) => c.id)] : null;
  }

  /**
   * Builds the product filter. `withVariantAndPrice: false` gives the scope
   * used for facets, so the filter panel still lists the other options.
   */
  where(
    q: ListProductsQuery,
    categoryIds: string[] | undefined,
    { withVariantAndPrice = true } = {},
  ): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = { status: 'ACTIVE' };
    if (categoryIds) where.categoryId = { in: categoryIds };
    if (q.q) {
      const contains = { contains: escapeLike(q.q), mode: 'insensitive' } as const;
      where.OR = [{ name: contains }, { nameSq: contains }];
    }

    const variant: Prisma.ProductVariantWhereInput = {};
    if (q.inStock) variant.stockQty = { gt: 0 };
    if (withVariantAndPrice) {
      if (q.size.length) variant.size = { in: q.size };
      if (q.color.length) variant.color = { in: q.color };
      if (q.min !== undefined || q.max !== undefined) {
        where.priceCents = { gte: q.min, lte: q.max };
      }
    }
    if (Object.keys(variant).length) where.variants = { some: variant };
    return where;
  }

  /** Active products for "you may also like" and cards by slug. */
  cards(
    where: Prisma.ProductWhereInput,
    take: number,
    orderBy: Prisma.ProductOrderByWithRelationInput[] = [],
  ) {
    return this.prisma.product.findMany({
      where: { ...where, status: 'ACTIVE' },
      orderBy,
      take,
      select: CARD_SELECT,
    });
  }

  /**
   * In-stock products ranked by likeness to the ones viewed (newest first), at
   * most `perCategory` from each category. A product's score adds up:
   *   3 x share of recent views in its category
   *   2 x how often others viewed it together with these (3+ times, else noise)
   *   1 x share of recent views in one of its colours
   *   1 x closeness to the prices viewed in that category
   * Each older view counts a quarter less. Ties go to the newest product.
   */
  rankSimilar(viewed: string[], perCategory: number) {
    return this.prisma.$queryRaw<ScoredProduct[]>`
      WITH seen AS (
        SELECT p."id", p."categoryId", ln(GREATEST(p."priceCents", 1)) AS price,
               power(0.75, r.ord - 1) / SUM(power(0.75, r.ord - 1)) OVER () AS w
        FROM unnest(${viewed}::text[]) WITH ORDINALITY AS r(slug, ord)
        JOIN "Product" p ON p."slug" = r.slug AND p."status" = 'ACTIVE'
      ),
      by_category AS (
        SELECT "categoryId", SUM(w) AS share, SUM(w * price) / SUM(w) AS price
        FROM seen WHERE "categoryId" IS NOT NULL GROUP BY "categoryId"
      ),
      by_color AS (
        SELECT c."color", SUM(s.w) AS share
        FROM seen s
        JOIN (SELECT DISTINCT "productId", "color" FROM "ProductVariant") c
          ON c."productId" = s."id"
        GROUP BY c."color"
      ),
      pairs AS (
        SELECT s."id" AS seen, s.w, c."productBId" AS other, c."count"
        FROM seen s JOIN "ProductCoView" c ON c."productAId" = s."id"
        UNION ALL
        SELECT s."id", s.w, c."productAId", c."count"
        FROM seen s JOIN "ProductCoView" c ON c."productBId" = s."id"
      ),
      together AS (
        SELECT other, SUM(w * "count" / top) AS share
        FROM (SELECT *, MAX("count") OVER (PARTITION BY seen) AS top FROM pairs) x
        WHERE "count" >= 3
        GROUP BY other
      ),
      scored AS (
        SELECT p."id", p."categoryId", p."createdAt",
               (3 * COALESCE(cat.share, 0)
                + 2 * COALESCE(t.share, 0)
                + COALESCE((SELECT MAX(col.share) FROM by_color col
                            JOIN "ProductVariant" v ON v."color" = col."color"
                            WHERE v."productId" = p."id" AND v."stockQty" > 0), 0)
                + COALESCE(exp(-2 * abs(ln(GREATEST(p."priceCents", 1)) - cat.price)), 0)
               )::float8 AS score
        FROM "Product" p
        LEFT JOIN by_category cat ON cat."categoryId" = p."categoryId"
        LEFT JOIN together t ON t.other = p."id"
        WHERE p."status" = 'ACTIVE'
          AND EXISTS (SELECT 1 FROM seen)
          AND p."id" NOT IN (SELECT "id" FROM seen)
          AND EXISTS (SELECT 1 FROM "ProductVariant" v
                      WHERE v."productId" = p."id" AND v."stockQty" > 0)
      )
      SELECT "id", "categoryId", score
      FROM (SELECT *, row_number() OVER (
              PARTITION BY "categoryId" ORDER BY score DESC, "createdAt" DESC, "id") AS place
            FROM scored) ranked
      WHERE place <= ${perCategory}
      ORDER BY score DESC, "createdAt" DESC, "id"`;
  }

  async list(where: Prisma.ProductWhereInput, q: ListProductsQuery) {
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: ORDER_BY[q.sort],
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: CARD_SELECT,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { rows, total };
  }

  async facetSource(scope: Prisma.ProductWhereInput, inStockOnly: boolean) {
    const [variants, price] = await Promise.all([
      // Fine to aggregate in memory up to ~50k SKUs (and responses are CDN-cached);
      // move to a GROUP BY view or the search engine past that.
      this.prisma.productVariant.findMany({
        where: { product: scope, ...(inStockOnly ? { stockQty: { gt: 0 } } : {}) },
        select: {
          productId: true,
          size: true,
          color: true,
          product: { select: { priceCents: true } },
        },
      }),
      this.prisma.product.aggregate({
        where: scope,
        _min: { priceCents: true },
        _max: { priceCents: true },
      }),
    ]);
    return { variants, price };
  }

  findActiveBySlug(slug: string) {
    return this.prisma.product.findFirst({
      where: { slug, status: 'ACTIVE' },
      select: {
        id: true,
        slug: true,
        name: true,
        description: true,
        details: true,
        nameSq: true,
        descriptionSq: true,
        detailsSq: true,
        priceCents: true,
        categoryId: true,
        category: { select: { slug: true, name: true, nameSq: true } },
        images: { select: { url: true, alt: true }, orderBy: { position: 'asc' } },
        variants: {
          select: {
            id: true,
            sku: true,
            size: true,
            color: true,
            priceCents: true,
            stockQty: true,
          },
        },
      },
    });
  }

  /** Every category with how many live products sit directly in it. */
  listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        nameSq: true,
        parentId: true,
        imageUrl: true,
        _count: { select: { products: { where: { status: 'ACTIVE' } } } },
      },
    });
  }
}
