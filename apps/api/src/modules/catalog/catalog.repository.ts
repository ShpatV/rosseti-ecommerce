import type { Prisma, PrismaClient } from '../../db/client.js';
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
   * used for facets, so the filter panel still shows the other options.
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
        select: { productId: true, size: true, color: true },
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
