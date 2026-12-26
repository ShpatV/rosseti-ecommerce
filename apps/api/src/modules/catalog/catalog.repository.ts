import { Prisma, type PrismaClient } from '../../db/client.js';
import type { ScoredProduct } from './recommendations.js';
import type { ListProductsQuery } from './catalog.schemas.js';
import { onSaleWhere, priceNow, priceNowWhere, SALE_SELECT } from './sale.js';
import type { SearchTerm } from './search.js';

const NEWEST: Prisma.ProductOrderByWithRelationInput[] = [{ createdAt: 'desc' }, { id: 'desc' }];

const escapeLike = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/** The least similar a word may be to count as a typo of another (0 to 1, pg_trgm). */
const TYPO_SIMILARITY = 0.45;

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
  ...SALE_SELECT,
  createdAt: true,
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
   * Live products matching every search term, in any order, in their names (both
   * languages), category, colours or sizes. When nothing does, tries again allowing typos.
   */
  async searchIds(terms: SearchTerm[]): Promise<string[]> {
    if (!terms.length) return [];
    const exact = terms.map((t) => Prisma.sql`d.words LIKE ANY(${t.patterns}::text[])`);
    const found = await this.matching(exact);
    if (found.length || !terms.some((t) => t.fuzzy)) return found;
    return this.matching(
      terms.map((t, i) =>
        t.fuzzy
          ? Prisma.sql`(${exact[i]!} OR word_similarity(${t.fuzzy}, d.words) >= ${TYPO_SIMILARITY})`
          : exact[i]!,
      ),
    );
  }

  /** Live products with this text in their name, in either language. */
  async idsByName(text: string): Promise<string[]> {
    const contains = { contains: escapeLike(text), mode: 'insensitive' } as const;
    const rows = await this.prisma.product.findMany({
      where: { status: 'ACTIVE', OR: [{ name: contains }, { nameSq: contains }] },
      select: { id: true },
    });
    return rows.map((r) => r.id);
  }

  private async matching(conditions: Prisma.Sql[]) {
    // Folded like fold() in search.ts: lower case, no diacritics, single spaces between words.
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT d.id FROM (
        SELECT p."id",
               ' ' || regexp_replace(
                 translate(
                   lower(concat_ws(' ', p."name", p."nameSq", c."name", c."nameSq", v.options)),
                   'ëçËÇéèêáàâäãåíìîïóòôöõúùûüñšžćčđ', 'ececeeeaaaaaaiiiiooooouuuunszccd'),
                 '[^a-z0-9]+', ' ', 'g') || ' ' AS words
        FROM "Product" p
        LEFT JOIN "Category" c ON c."id" = p."categoryId"
        LEFT JOIN LATERAL (
          SELECT string_agg(DISTINCT x."color" || ' ' || x."size", ' ') AS options
          FROM "ProductVariant" x WHERE x."productId" = p."id"
        ) v ON true
        WHERE p."status" = 'ACTIVE'
      ) d
      WHERE ${Prisma.join(conditions, ' AND ')}`;
    return rows.map((r) => r.id);
  }

  /**
   * Builds the product filter. `withVariantAndPrice: false` gives the scope
   * used for facets, so the filter panel still lists the other options.
   */
  where(
    q: ListProductsQuery,
    categoryIds: string[] | undefined,
    {
      withVariantAndPrice = true,
      searchIds,
      now = new Date(),
    }: { withVariantAndPrice?: boolean; searchIds?: string[]; now?: Date } = {},
  ): Prisma.ProductWhereInput {
    const where: Prisma.ProductWhereInput = { status: 'ACTIVE' };
    if (categoryIds) where.categoryId = { in: categoryIds };
    if (searchIds) where.id = { in: searchIds };
    const all: Prisma.ProductWhereInput[] = [];
    if (q.sale) all.push(onSaleWhere(now));

    const variant: Prisma.ProductVariantWhereInput = {};
    if (q.inStock) variant.stockQty = { gt: 0 };
    if (withVariantAndPrice) {
      if (q.size.length) variant.size = { in: q.size };
      if (q.color.length) variant.color = { in: q.color };
      if (q.min !== undefined || q.max !== undefined) {
        all.push(priceNowWhere({ gte: q.min, lte: q.max }, now));
      }
    }
    if (Object.keys(variant).length) where.variants = { some: variant };
    if (all.length) where.AND = all;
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

  async list(where: Prisma.ProductWhereInput, q: ListProductsQuery, now = new Date()) {
    if (q.sort !== 'newest') return this.listByPrice(where, q, now);
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: NEWEST,
        skip: (q.page - 1) * q.pageSize,
        take: q.pageSize,
        select: CARD_SELECT,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { rows, total };
  }

  /**
   * The current price depends on the clock (sales start and end), so no index can sort by
   * it: read the prices of everything that matches, sort here, load one page of cards.
   */
  private async listByPrice(where: Prisma.ProductWhereInput, q: ListProductsQuery, now: Date) {
    const prices = await this.prisma.product.findMany({
      where,
      orderBy: NEWEST,
      select: { id: true, ...SALE_SELECT },
    });
    const direction = q.sort === 'price-asc' ? 1 : -1;
    const ids = prices
      .map((p) => ({ id: p.id, price: priceNow(p, null, now).priceCents }))
      // Stable: equal prices stay newest first.
      .sort((a, b) => direction * (a.price - b.price))
      .slice((q.page - 1) * q.pageSize, q.page * q.pageSize)
      .map((p) => p.id);
    const cards = new Map(
      (await this.cards({ id: { in: ids } }, ids.length)).map((c) => [c.id, c]),
    );
    return { rows: ids.flatMap((id) => cards.get(id) ?? []), total: prices.length };
  }

  countOnSale(now = new Date()) {
    return this.prisma.product.count({ where: { status: 'ACTIVE', AND: [onSaleWhere(now)] } });
  }

  /** Live products the team picked for "Complete the look", in their order. */
  async lookIds(productId: string) {
    const rows = await this.prisma.productLook.findMany({
      where: { productId, item: { status: 'ACTIVE' } },
      orderBy: { position: 'asc' },
      select: { itemId: true },
    });
    return rows.map((r) => r.itemId);
  }

  async facetSource(scope: Prisma.ProductWhereInput, inStockOnly: boolean, now = new Date()) {
    const [variants, regular, sale] = await Promise.all([
      // Fine to aggregate in memory up to ~50k SKUs (and responses are CDN-cached);
      // move to a GROUP BY view or the search engine past that.
      this.prisma.productVariant.findMany({
        where: { product: scope, ...(inStockOnly ? { stockQty: { gt: 0 } } : {}) },
        select: {
          productId: true,
          size: true,
          color: true,
          product: { select: SALE_SELECT },
        },
      }),
      this.prisma.product.aggregate({
        where: { AND: [scope, { NOT: onSaleWhere(now) }] },
        _min: { priceCents: true },
        _max: { priceCents: true },
      }),
      this.prisma.product.aggregate({
        where: { AND: [scope, onSaleWhere(now)] },
        _min: { salePriceCents: true },
        _max: { salePriceCents: true },
      }),
    ]);
    const known = (xs: (number | null)[]) => xs.filter((x) => x !== null);
    const lows = known([regular._min.priceCents, sale._min.salePriceCents]);
    const highs = known([regular._max.priceCents, sale._max.salePriceCents]);
    return {
      variants,
      price: {
        min: lows.length ? Math.min(...lows) : null,
        max: highs.length ? Math.max(...highs) : null,
      },
    };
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
        ...SALE_SELECT,
        createdAt: true,
        fit: true,
        modelHeightCm: true,
        modelSize: true,
        categoryId: true,
        category: { select: { slug: true, name: true, nameSq: true } },
        images: { select: { url: true, alt: true, color: true }, orderBy: { position: 'asc' } },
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
