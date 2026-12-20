import type { Prisma, PrismaClient, TransactionClient } from '../../db/client.js';

const productSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  details: true,
  nameSq: true,
  descriptionSq: true,
  detailsSq: true,
  priceCents: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  version: true,
  category: { select: { id: true, slug: true, name: true } },
  images: {
    select: { id: true, url: true, alt: true, position: true },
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
    images?: { url: string; alt: string }[],
  ) {
    if (images) {
      await tx.productImage.deleteMany({ where: { productId: id } });
      await tx.productImage.createMany({
        data: images.map((img, position) => ({ ...img, productId: id, position })),
      });
    }
    return tx.product.update({ where: { id }, data, select: productSelect });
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
