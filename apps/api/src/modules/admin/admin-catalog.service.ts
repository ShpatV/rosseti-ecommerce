import { claimVersion } from '../../db/versioned.js';
import type { RestockNotifier } from '../stock-alerts/stock-alerts.service.js';
import { setRlsContext } from '../../db/rls.js';
import type { PrismaClient } from '../../db/client.js';
import { BadRequestError, NotFoundError } from '../../lib/errors.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { InventoryRepository } from '../inventory/inventory.repository.js';
import type { AdminCatalogRepository, AdminProductRow } from './admin-catalog.repository.js';
import type {
  CreateProductInput,
  ListAdminProductsQuery,
  UpdateProductInput,
} from './admin-catalog.schemas.js';

export interface Actor {
  id: string;
}

const present = (p: AdminProductRow) => ({
  ...p,
  totalStock: p.variants.reduce((sum, v) => sum + v.stockQty, 0),
});

/**
 * Back-office catalog rules. Every write runs in a transaction together with
 * its audit entry, so the log can never miss a change.
 */
export class AdminCatalogService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: AdminCatalogRepository,
    private readonly inventory: InventoryRepository,
    private readonly audit: AuditRepository,
    private readonly restock?: RestockNotifier,
  ) {}

  async listProducts(q: ListAdminProductsQuery) {
    const { rows, total } = await this.repo.listProducts(
      {
        ...(q.status ? { status: q.status } : {}),
        ...(q.q
          ? {
              OR: [
                { name: { contains: q.q, mode: 'insensitive' } },
                { slug: { contains: q.q, mode: 'insensitive' } },
                { variants: { some: { sku: { contains: q.q, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      q.page,
      q.pageSize,
    );
    return {
      items: rows.map(present),
      page: q.page,
      pageSize: q.pageSize,
      total,
      totalPages: Math.ceil(total / q.pageSize),
    };
  }

  async getProduct(id: string) {
    const p = await this.repo.findProduct(this.prisma, id);
    if (!p) throw new NotFoundError('Product not found');
    return present(p);
  }

  createProduct(actor: Actor, input: CreateProductInput) {
    return this.prisma.$transaction(async (tx) => {
      const p = await this.repo.createProduct(tx, {
        slug: input.slug,
        name: input.name,
        description: input.description ?? null,
        details: input.details ?? null,
        // Blank Albanian copy is stored as null so the English fallback applies.
        nameSq: input.nameSq || null,
        descriptionSq: input.descriptionSq || null,
        detailsSq: input.detailsSq || null,
        priceCents: input.priceCents,
        status: input.status,
        ...(input.categoryId ? { category: { connect: { id: input.categoryId } } } : {}),
        variants: { create: input.variants },
        images: { create: input.images.map((img, position) => ({ ...img, position })) },
      });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'product.create',
        entity: 'Product',
        entityId: p.id,
        data: { slug: p.slug, status: p.status },
      });
      return present(p);
    });
  }

  updateProduct(actor: Actor, id: string, input: UpdateProductInput) {
    const { images, categoryId, version, ...fields } = input;
    return this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, 'product', id, version);
      const p = await this.repo.updateProduct(
        tx,
        id,
        {
          ...fields,
          ...(categoryId === undefined
            ? {}
            : categoryId === null
              ? { category: { disconnect: true } }
              : { category: { connect: { id: categoryId } } }),
        },
        images,
      );
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'product.update',
        entity: 'Product',
        entityId: id,
        data: { fields: Object.keys(input).filter((k) => k !== 'version') },
      });
      return present(p);
    });
  }

  /** Products are archived, never deleted: past orders keep pointing at them. */
  archiveProduct(actor: Actor, id: string) {
    return this.prisma.$transaction(async (tx) => {
      // Bumps the version too, so an editor still holding the old copy cannot un-archive it.
      await this.repo.updateProduct(tx, id, { status: 'ARCHIVED', version: { increment: 1 } });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'product.archive',
        entity: 'Product',
        entityId: id,
      });
    });
  }

  addVariant(
    actor: Actor,
    productId: string,
    input: { sku: string; size: string; color: string; stockQty: number; priceCents?: number },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const exists = await tx.product.count({ where: { id: productId } });
      if (!exists) throw new NotFoundError('Product not found');
      const v = await this.repo.createVariant(tx, { ...input, productId });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'variant.create',
        entity: 'ProductVariant',
        entityId: v.id,
        data: { productId, sku: v.sku, stockQty: v.stockQty },
      });
      return v;
    });
  }

  updateVariant(
    actor: Actor,
    id: string,
    input: {
      sku?: string;
      size?: string;
      color?: string;
      priceCents?: number | null;
      version: number;
    },
  ) {
    const { version, ...changes } = input;
    return this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, 'productVariant', id, version);
      const v = await this.repo.updateVariant(tx, id, changes);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'variant.update',
        entity: 'ProductVariant',
        entityId: id,
        data: { fields: Object.keys(changes) },
      });
      return v;
    });
  }

  adjustStock(actor: Actor, variantId: string, delta: number, reason: string) {
    return this.prisma.$transaction(async (tx) => {
      // Staff context: the restock hook reads the (RLS-protected) waiting list.
      await setRlsContext(tx, { role: 'staff' });
      const stockQty = await this.inventory.adjust(tx, variantId, delta);
      if (delta > 0) await this.restock?.afterRestock(tx, [variantId]);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'stock.adjust',
        entity: 'ProductVariant',
        entityId: variantId,
        data: { delta, reason, stockQty },
      });
      const v = await this.repo.findVariant(tx, variantId);
      return v!;
    });
  }

  listCategories() {
    return this.repo.listCategories();
  }

  createCategory(
    actor: Actor,
    input: {
      slug: string;
      name: string;
      nameSq?: string | null;
      parentId?: string | null;
      sortOrder: number;
      imageUrl?: string | null;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const c = await this.repo.createCategory(tx, { ...input, parentId: input.parentId ?? null });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'category.create',
        entity: 'Category',
        entityId: c.id,
        data: { slug: c.slug },
      });
      return c;
    });
  }

  updateCategory(
    actor: Actor,
    id: string,
    input: {
      slug?: string;
      name?: string;
      nameSq?: string | null;
      parentId?: string | null;
      sortOrder?: number;
      imageUrl?: string | null;
      version: number;
    },
  ) {
    const { version, ...changes } = input;
    return this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, 'category', id, version);
      if (changes.parentId) {
        const chain = await this.repo.ancestorIds(tx, changes.parentId);
        if (chain.includes(id)) throw new BadRequestError('A category cannot be inside itself');
      }
      const c = await this.repo.updateCategory(tx, id, changes);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'category.update',
        entity: 'Category',
        entityId: id,
        data: { fields: Object.keys(changes) },
      });
      return c;
    });
  }

  deleteCategory(actor: Actor, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const c = await this.repo.deleteCategory(tx, id);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'category.delete',
        entity: 'Category',
        entityId: id,
        data: { slug: c.slug },
      });
    });
  }
}
