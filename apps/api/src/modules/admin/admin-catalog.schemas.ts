import { z } from 'zod';
import { editVersion, hasChanges, safeUrl } from '../../lib/validation.js';

const slug = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes');
const cents = z.number().int().min(0).max(10_000_000);
const text = (max: number) => z.string().trim().min(1).max(max);

const imageUrl = safeUrl;

export const imageInput = z.strictObject({
  url: imageUrl,
  alt: z.string().trim().max(200),
  /** Variant colour the photo shows; null = any colour. */
  color: text(40).nullable().optional(),
});

/** Fits the shop has words for in both languages. */
export const FITS = ['SLIM', 'REGULAR', 'RELAXED', 'TAILORED'] as const;

const merchandising = {
  salePriceCents: cents.nullable().optional(),
  saleStartsAt: z.coerce.date().nullable().optional(),
  saleEndsAt: z.coerce.date().nullable().optional(),
  fit: z.enum(FITS).nullable().optional(),
  modelHeightCm: z.number().int().min(100).max(230).nullable().optional(),
  modelSize: text(30).nullable().optional(),
  /** "Complete the look": other products, in the order shown. */
  lookIds: z
    .array(z.uuid())
    .max(8)
    .refine((ids) => new Set(ids).size === ids.length, 'The same product is there twice')
    .optional(),
};

export const variantInput = z.strictObject({
  sku: text(64).regex(/^[A-Za-z0-9._-]+$/, 'Letters, numbers, dot, dash, underscore'),
  size: text(30),
  color: text(40),
  stockQty: z.number().int().min(0).max(1_000_000),
  priceCents: cents.optional(),
});

/** Fabric & care: plain text only, rendered as text on the product page. */
const details = z
  .string()
  .trim()
  .max(3000)
  .refine((v) => !/<\s*\/?\s*[a-z!?]/i.test(v), 'Use plain text: HTML tags are not allowed');

export const createProductSchema = z.strictObject({
  slug,
  name: text(200),
  description: z.string().trim().max(5000).optional(),
  details: details.optional(),
  nameSq: text(200).nullable().optional(),
  descriptionSq: z.string().trim().max(5000).nullable().optional(),
  detailsSq: details.nullable().optional(),
  priceCents: cents,
  ...merchandising,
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
    details: details.nullable().optional(),
    nameSq: text(200).nullable().optional(),
    descriptionSq: z.string().trim().max(5000).nullable().optional(),
    detailsSq: details.nullable().optional(),
    priceCents: cents.optional(),
    ...merchandising,
    status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
    categoryId: z.uuid().nullable().optional(),
    images: z.array(imageInput).max(30).optional(),
    version: editVersion,
  })
  .refine(hasChanges, 'Nothing to update');

export const updateVariantSchema = z
  .strictObject({
    sku: variantInput.shape.sku.optional(),
    size: text(30).optional(),
    color: text(40).optional(),
    priceCents: cents.nullable().optional(),
    version: editVersion,
  })
  .refine(hasChanges, 'Nothing to update');

export const stockAdjustmentSchema = z.strictObject({
  delta: z
    .number()
    .int()
    .min(-100_000)
    .max(100_000)
    .refine((d) => d !== 0, 'delta cannot be 0'),
  reason: text(200),
});

/** A sale on a whole category (with its sub-categories), or on every product. */
export const saleScopeSchema = z.strictObject({ categoryId: z.uuid().optional() });
export const createSaleSchema = saleScopeSchema
  .extend({
    percent: z.number().int().min(1).max(90),
    startsAt: z.coerce.date().nullable().default(null),
    endsAt: z.coerce.date().nullable().default(null),
  })
  .refine(
    (s) => !s.startsAt || !s.endsAt || s.startsAt < s.endsAt,
    'The end must be after the start',
  )
  .refine((s) => !s.endsAt || s.endsAt > new Date(), 'The end is already past');
export type CreateSaleInput = z.output<typeof createSaleSchema>;

export const listAdminProductsSchema = z.strictObject({
  q: z.string().trim().min(1).max(100).optional(),
  status: z.enum(['DRAFT', 'ACTIVE', 'ARCHIVED']).optional(),
  /** Products with a sale set: running, planned or over. */
  sale: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export const categoryInput = z.strictObject({
  slug,
  name: text(100),
  nameSq: text(100).nullable().optional(),
  parentId: z.uuid().nullable().optional(),
  sortOrder: z.number().int().min(0).max(10_000).default(0),
  imageUrl: safeUrl.nullable().optional(),
});

export const updateCategorySchema = z
  .strictObject({
    slug: slug.optional(),
    name: text(100).optional(),
    nameSq: text(100).nullable().optional(),
    parentId: z.uuid().nullable().optional(),
    sortOrder: z.number().int().min(0).max(10_000).optional(),
    imageUrl: safeUrl.nullable().optional(),
    version: editVersion,
  })
  .refine(hasChanges, 'Nothing to update');

export const idParams = z.strictObject({ id: z.uuid() });

export type CreateProductInput = z.output<typeof createProductSchema>;
export type UpdateProductInput = z.output<typeof updateProductSchema>;
export type ListAdminProductsQuery = z.output<typeof listAdminProductsSchema>;
