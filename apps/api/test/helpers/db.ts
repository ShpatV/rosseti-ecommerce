import { createPrismaClient, type PrismaClient } from '../../src/db/client.js';
import { TEST_APP_DATABASE_URL, TEST_DATABASE_URL } from './test-env.js';

/** Client for the code under test: connects as rosseti_app, so RLS applies. */
export function createTestPrisma(): PrismaClient {
  // A pool larger than the concurrency in our tests, so requests really race.
  return createPrismaClient(TEST_APP_DATABASE_URL, { max: 30 });
}

/** Owner client for setup, cleanup and assertions (bypasses RLS). */
export function createAdminPrisma(): PrismaClient {
  return createPrismaClient(TEST_DATABASE_URL, { max: 5 });
}

/** Pass the admin client: the runtime role is not allowed to TRUNCATE. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "OrderItem", "Order", "Customer", "ProductVariant", "ProductImage", "Product", "Category", "StaffUser", "AuditLog", "Banner", "Promotion", "Notification", "StoreSettings", "EmailTemplate", "InfoPage", "AssistantAnswer", "AssistantMiss", "AssistantReading", "AssistantAiUse", "HomePage", "CustomMadeOptions", "CustomRequest", "CustomRequestFile" RESTART IDENTITY CASCADE',
  );
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "Order_number_seq" RESTART WITH 10001');
  await prisma.$executeRawUnsafe('ALTER SEQUENCE "CustomRequest_number_seq" RESTART WITH 1001');
}

let seq = 0;

export async function createProductWithVariant(
  prisma: PrismaClient,
  opts: { stockQty: number; priceCents?: number; size?: string; color?: string },
) {
  seq += 1;
  const product = await prisma.product.create({
    data: {
      slug: `test-product-${seq}-${Date.now()}`,
      name: `Test Product ${seq}`,
      priceCents: opts.priceCents ?? 2500,
      status: 'ACTIVE',
    },
  });
  const variant = await prisma.productVariant.create({
    data: {
      productId: product.id,
      sku: `SKU-${seq}-${Date.now()}`,
      size: opts.size ?? 'M',
      color: opts.color ?? 'Black',
      stockQty: opts.stockQty,
    },
  });
  return { product, variant };
}

export async function createStaff(
  prisma: PrismaClient,
  opts: { email: string; password: string; role?: 'ADMIN' | 'STAFF'; active?: boolean },
) {
  const { hashPassword } = await import('../../src/modules/auth/password.js');
  return prisma.staffUser.create({
    data: {
      email: opts.email,
      name: opts.email.split('@')[0] ?? 'staff',
      passwordHash: await hashPassword(opts.password),
      role: opts.role ?? 'STAFF',
      active: opts.active ?? true,
    },
  });
}
