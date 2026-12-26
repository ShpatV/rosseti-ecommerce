import { NotFoundError } from '../../lib/errors.js';
import type { CatalogRepository } from './catalog.repository.js';
import { mixCategories } from './recommendations.js';
import { isOnSale, priceNow, type SaleFields } from './sale.js';
import { searchTerms } from './search.js';
import {
  lowStockOf,
  NEW_FOR_DAYS,
  sortSizes,
  type ListProductsQuery,
  type StockPolicy,
} from './catalog.schemas.js';

export interface Facet {
  value: string;
  count: number;
}

export interface CategoryNode {
  slug: string;
  name: string;
  nameSq: string | null;
  imageUrl: string | null;
  /** Live products in the category and its sub-categories. */
  productCount: number;
  children: CategoryNode[];
}

const unique = <T>(xs: T[]) => [...new Set(xs)];

/**
 * Counts distinct matching products per value. Values that nothing matches
 * stay listed with 0, so options don't jump around while filtering.
 */
function facet(rows: { productId: string; value: string; matches: boolean }[]): Facet[] {
  const byValue = new Map<string, Set<string>>();
  for (const { productId, value, matches } of rows) {
    if (!byValue.has(value)) byValue.set(value, new Set());
    if (matches) byValue.get(value)!.add(productId);
  }
  return [...byValue.entries()].map(([value, ids]) => ({ value, count: ids.size }));
}

type CardRow = Awaited<ReturnType<CatalogRepository['cards']>>[number];

const isNew = (createdAt: Date) =>
  Date.now() - createdAt.getTime() < NEW_FOR_DAYS * 24 * 60 * 60 * 1000;

/** The product card shape: availability only, never stock counts. */
function toCard(p: CardRow) {
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    nameSq: p.nameSq,
    ...priceNow(p),
    isNew: isNew(p.createdAt),
    imageUrl: p.images[0]?.url ?? null,
    // Second photo for the hover swap on product cards.
    hoverImageUrl: p.images[1]?.url ?? null,
    inStock: p.variants.some((v) => v.stockQty > 0),
    sizes: sortSizes(unique(p.variants.map((v) => v.size))),
    colors: unique(p.variants.map((v) => v.color)).sort(),
    category: p.category,
  };
}

const RELATED_COUNT = 4;
const PICKED_COUNT = 8;

export interface RatingSource {
  /** Average and number of approved reviews; null without any. */
  rating(productId: string): Promise<{ average: number; count: number } | null>;
}

/**
 * Business rules for browsing: only ACTIVE products, never reveal exact stock
 * (only available / lowStock), sizes in shopper order.
 */
export class CatalogService {
  constructor(
    private readonly repo: CatalogRepository,
    private readonly stock?: StockPolicy,
    private readonly reviews?: RatingSource,
  ) {}

  /**
   * `nameOnly` is for the chat, which has already worked out the garment and must not be
   * offered another one: the words have to be in the product's name, as they are.
   */
  async listProducts(q: ListProductsQuery, { nameOnly = false } = {}) {
    let categoryIds: string[] | undefined;
    if (q.category) categoryIds = (await this.repo.categoryScope(q.category)) ?? [];

    const now = new Date();
    const searchIds = q.q
      ? await (nameOnly ? this.repo.idsByName(q.q) : this.repo.searchIds(searchTerms(q.q)))
      : undefined;
    const where = this.repo.where(q, categoryIds, { searchIds, now });
    const scope = this.repo.where(q, categoryIds, { searchIds, now, withVariantAndPrice: false });

    const [{ rows, total }, facetSource] = await Promise.all([
      this.repo.list(where, q, now),
      this.repo.facetSource(scope, q.inStock === true, now),
    ]);

    // Each group's counts follow the other filters but not its own, so shoppers
    // see what adding a second size or colour would give.
    const inPrice = (p: SaleFields) => {
      const { priceCents } = priceNow(p, null, now);
      return (
        (q.min === undefined || priceCents >= q.min) && (q.max === undefined || priceCents <= q.max)
      );
    };
    const chosen = (values: string[], value: string) => !values.length || values.includes(value);

    const sizeFacet = facet(
      facetSource.variants.map((v) => ({
        productId: v.productId,
        value: v.size,
        matches: inPrice(v.product) && chosen(q.color, v.color),
      })),
    );
    const saleFacet = facet(
      facetSource.variants
        .filter((v) => isOnSale(v.product, now))
        .map((v) => ({
          productId: v.productId,
          value: 'sale',
          matches: inPrice(v.product) && chosen(q.size, v.size) && chosen(q.color, v.color),
        })),
    );
    const sizeOrder = sortSizes(sizeFacet.map((f) => f.value));

    return {
      items: rows.map(toCard),
      page: q.page,
      pageSize: q.pageSize,
      total,
      totalPages: Math.ceil(total / q.pageSize),
      facets: {
        sizes: sizeFacet.sort((a, b) => sizeOrder.indexOf(a.value) - sizeOrder.indexOf(b.value)),
        colors: facet(
          facetSource.variants.map((v) => ({
            productId: v.productId,
            value: v.color,
            matches: inPrice(v.product) && chosen(q.size, v.size),
          })),
        ).sort((a, b) => a.value.localeCompare(b.value)),
        priceCents: facetSource.price,
        /** Products on sale among these; null = nothing here is, so no Sale filter. */
        sale: saleFacet[0]?.count ?? null,
      },
    };
  }

  /** How many products are on sale now: the shop shows its Sale link only when there are any. */
  async saleSummary() {
    return { count: await this.repo.countOnSale() };
  }

  async getProduct(slug: string) {
    const p = await this.repo.findActiveBySlug(slug);
    if (!p) throw new NotFoundError('Product not found');

    const [lowStockAt, look, rating] = await Promise.all([
      lowStockOf(this.stock),
      this.repo.lookIds(p.id).then((ids) => this.cardsById(ids)),
      this.reviews?.rating(p.id) ?? null,
    ]);
    const now = new Date();
    const sizeOrder = sortSizes(unique(p.variants.map((v) => v.size)));
    const variants = [...p.variants]
      .sort(
        (a, b) =>
          sizeOrder.indexOf(a.size) - sizeOrder.indexOf(b.size) || a.color.localeCompare(b.color),
      )
      .map((v) => ({
        id: v.id,
        sku: v.sku,
        size: v.size,
        color: v.color,
        ...priceNow(p, v.priceCents, now),
        available: v.stockQty > 0,
        lowStock: v.stockQty > 0 && v.stockQty <= lowStockAt,
      }));

    return {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      details: p.details,
      nameSq: p.nameSq,
      descriptionSq: p.descriptionSq,
      detailsSq: p.detailsSq,
      ...priceNow(p, null, now),
      saleEndsAt: isOnSale(p, now) ? p.saleEndsAt : null,
      isNew: isNew(p.createdAt),
      fit: p.fit,
      modelHeightCm: p.modelHeightCm,
      modelSize: p.modelSize,
      rating,
      look,
      category: p.category,
      images: p.images,
      variants,
    };
  }

  /** "You may also like": the products closest to this one, same category first. */
  async related(slug: string) {
    const p = await this.repo.findActiveBySlug(slug);
    if (!p) throw new NotFoundError('Product not found');
    const ranked = await this.repo.rankSimilar([slug], RELATED_COUNT);
    return this.cardsById(ranked.slice(0, RELATED_COUNT).map((r) => r.id));
  }

  /** "Picked for you": ranked by what the shopper opened last (newest first). */
  async recommend(recent: string[]) {
    const ranked = await this.repo.rankSimilar(recent, PICKED_COUNT);
    return this.cardsById(mixCategories(ranked, PICKED_COUNT));
  }

  private async cardsById(ids: string[]) {
    if (!ids.length) return [];
    const rows = await this.repo.cards({ id: { in: ids } }, ids.length);
    const byId = new Map(rows.map((r) => [r.id, r]));
    return ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [toCard(row)] : [];
    });
  }

  /** Live cards for slugs kept in the browser (wishlist, recently viewed), in that order. */
  async cardsBySlug(slugs: string[]) {
    const rows = await this.repo.cards({ slug: { in: slugs } }, slugs.length);
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    return slugs.flatMap((s) => {
      const row = bySlug.get(s);
      return row ? [toCard(row)] : [];
    });
  }

  async categoryTree(): Promise<CategoryNode[]> {
    const rows = await this.repo.listCategories();
    const nodes = new Map(
      rows.map((r) => [
        r.id,
        {
          slug: r.slug,
          name: r.name,
          nameSq: r.nameSq,
          imageUrl: r.imageUrl,
          productCount: r._count.products,
          children: [] as CategoryNode[],
        },
      ]),
    );
    const roots: CategoryNode[] = [];
    for (const r of rows) {
      const node = nodes.get(r.id)!;
      const parent = r.parentId ? nodes.get(r.parentId) : undefined;
      (parent ? parent.children : roots).push(node);
      // Same scope as the category page: its own products plus direct children's.
      if (parent) parent.productCount += r._count.products;
    }
    return roots;
  }
}
