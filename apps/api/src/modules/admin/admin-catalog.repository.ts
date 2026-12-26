import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';
import { SALE_SELECT } from '../catalog/sale.js';

const productSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  details: true,
  nameSq: true,
  descriptionSq: true,
  detailsSq: true,
  ...SALE_SELECT,
  fit: true,
  modelHeightCm: true,
  modelSize: true,
  look: {
    select: { item: { select: { id: true, name: true, status: true } } },
    orderBy: { position: 'asc' },
  },
  status: true,
  createdAt: true,
  updatedAt: true,
  version: true,
  category: { select: { id: true, slug: true, name: true } },
  images: {
    select: { id: true, url: true, alt: true, color: true, position: true },
    orderBy: { position: 'asc' },
  },
  variants: {
    select: {
      id: true,
      sku: true,
      size: true,
      color: true,
      stockQty: true,
      priceCents: true,
      version: true,
    },
    orderBy: [{ color: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.ProductSelect;

export type AdminProductRow = Prisma.ProductGetPayload<{ select: typeof productSelect }>;

/** Data access for back-office catalog work (all statuses, exact stock). */
export class AdminCatalogRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findProduct(db: TransactionClient | PrismaClient, id: string) {
    return db.product.findUnique({ where: { id }, select: productSelect });
  }

  async listProducts(where: Prisma.ProductWhereInput, page: number, pageSize: number) {
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: productSelect,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { rows, total };
  }

  createProduct(tx: TransactionClient, data: Prisma.ProductCreateInput) {
    return tx.product.create({ data, select: productSelect });
  }

  async updateProduct(
    tx: TransactionClient,
    id: string,
    data: Prisma.ProductUpdateInput,
    images?: { url: string; alt: string; color?: string | null }[],
  ) {
    if (images) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: images.map((img, position) => ({ ...img, productId: id, position })),
      });
    }
    return tx.product.update({ where: { id }, data, select: productSelect });
  }

  async setLook(tx: TransactionClient, productId: string, itemIds: string[]) {
    await tx.productLook.deleteMany({ where: { productId } });
    await tx.productLook.createMany({
      data: itemIds.map((itemId, position) => ({ productId, itemId, position })),
    });
  }

  /** Bumps versions, so an editor holding the old price cannot save over the sale. */
  startSale(
    tx: TransactionClient,
    s: { percent: number; startsAt: Date | null; endsAt: Date | null },
    categoryIds: string[] | null,
  ) {
    return tx.$executeRaw`
      UPDATE "Product"
      SET "salePriceCents" = floor("priceCents"::numeric * ${100 - s.percent} / 100)::int,
          "saleStartsAt" = ${s.startsAt}, "saleEndsAt" = ${s.endsAt},
          "version" = "version" + 1, "updatedAt" = now()
      WHERE "status" <> 'ARCHIVED' AND "priceCents" > 0
        AND (${categoryIds === null} OR "categoryId" = ANY(${categoryIds ?? []}::uuid[]))`;
  }

  async endSale(tx: TransactionClient, categoryIds: string[] | null) {
    const { count } = await tx.product.updateMany({
      where: {
        salePriceCents: { not: null },
        ...(categoryIds ? { categoryId: { in: categoryIds } } : {}),
      },
      data: {
        salePriceCents: null,
        saleStartsAt: null,
        saleEndsAt: null,
        version: { increment: 1 },
      },
    });
    return count;
  }

  /** A category and everything below it (null = unknown id). */
  async categoryWithChildren(tx: TransactionClient, id: string) {
    const c = await tx.category.findUnique({
      where: { id },
      select: { id: true, children: { select: { id: true } } },
    });
    return c && [c.id, ...c.children.map((x) => x.id)];
  }

  createVariant(tx: TransactionClient, data: Prisma.ProductVariantUncheckedCreateInput) {
    return tx.productVariant.create({
      data,
      select: {
        id: true,
        sku: true,
        size: true,
        color: true,
        stockQty: true,
        priceCents: true,
        version: true,
      },
    });
  }

  updateVariant(tx: TransactionClient, id: string, data: Prisma.ProductVariantUpdateInput) {
    return tx.productVariant.update({
      where: { id },
      data,
      select: {
        id: true,
        sku: true,
        size: true,
        color: true,
        stockQty: true,
        priceCents: true,
        version: true,
      },
    });
  }

  findVariant(db: TransactionClient | PrismaClient, id: string) {
    return db.productVariant.findUnique({
      where: { id },
      select: {
        id: true,
        sku: true,
        size: true,
        color: true,
        stockQty: true,
        priceCents: true,
        version: true,
      },
    });
  }

  listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      select: {
        id: true,
        slug: true,
        name: true,
        nameSq: true,
        parentId: true,
        sortOrder: true,
        imageUrl: true,
        version: true,
      },
    });
  }

  createCategory(tx: TransactionClient, data: Prisma.CategoryUncheckedCreateInput) {
    return tx.category.create({ data });
  }

  updateCategory(tx: TransactionClient, id: string, data: Prisma.CategoryUncheckedUpdateInput) {
    return tx.category.update({ where: { id }, data });
  }

  deleteCategory(tx: TransactionClient, id: string) {
    return tx.category.delete({ where: { id } });
  }

  /** Ancestor chain of a category, to prevent cycles. */
  async ancestorIds(tx: TransactionClient, id: string): Promise<string[]> {
    const ids: string[] = [];
    let current: string | null = id;
    while (current && ids.length < 50) {
      ids.push(current);
      const row: { parentId: string | null } | null = await tx.category.findUnique({
        where: { id: current },
        select: { parentId: true },
      });
      current = row?.parentId ?? null;
    }
    return ids;
  }
}
