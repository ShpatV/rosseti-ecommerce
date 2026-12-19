import { z } from 'zod';

const slug = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
const cents = z.number().int().min(0).max(10_000_000);
const text = (max: number) => z.string().trim().min(1).max(max);

/** Only https URLs (R2 / CDN) or site-relative paths: no javascript:, data:, http:. */
const imageUrl = z
  .string()
  .trim()
  .max(1000)
  .refine(
    (u) => /^https:\/\/[^\s]+$/i.test(u) || /^\/[^\s/][^\s]*$/.test(u),
    'Must be an https URL',
  );

export const imageInput = z.strictObject({ url: imageUrl, alt: z.string().trim().max(200) });

export const variantInput = z.strictObject({
  sku: text(64).regex(/^[A-Za-z0-9._-]+$/, 'Letters, numbers, dot, dash, underscore'),
  size: text(30),
  color: text(40),
  stockQty: z.number().int().min(0).max(1_000_000),
  priceCents: cents.optional(),
});

export const createProductSchema = z.strictObject({
  slug,
  name: text(200),
  description: z.string().trim().max(5000).optional(),
  priceCents: cents,
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).default('DRAFT'),
  categoryId: z.uuid().nullable().optional(),
  variants: z.array(variantInput).max(200).default([]),
  images: z.array(imageInput).max(30).default([]),
});

export const updateProductSchema = z
  .strictObject({
    slug: slug.optional(),
    name: text(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priceCents: cents.optional(),
    status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
    categoryId: z.uuid().nullable().optional(),
    images: z.array(imageInput).max(30).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const updateVariantSchema = z
  .strictObject({
    sku: variantInput.shape.sku.optional(),
    size: text(30).optional(),
    color: text(40).optional(),
    priceCents: cents.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const stockAdjustmentSchema = z.strictObject({
  delta: z
    .number()
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((d) => d !== 0, 'delta cannot be 0'),
  reason: text(200),
});

export const listAdminProductsSchema = z.strictObject({
  q: z.string().trim().min(1).max(100).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const categoryInput = z.strictObject({
  slug,
  name: text(100),
  parentId: z.uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
});

export const updateCategorySchema = z
  .strictObject({
    slug: slug.optional(),
    name: text(100).optional(),
    parentId: z.uuid().nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

export const idParams = z.strictObject({ id: z.uuid() });

export type CreateProductInput = z.output<typeof createProductSchema>;
export type UpdateProductInput = z.output<typeof updateProductSchema>;
export type ListAdminProductsQuery = z.output<typeof listAdminProductsSchema>;
