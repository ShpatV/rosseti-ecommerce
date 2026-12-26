import { z } from 'zod';

export const PRODUCT_SORTS = ['newest', 'price-asc', 'price-desc'] as const;
export const MAX_PAGE_SIZE = 60;
export const LOW_STOCK_THRESHOLD = 3;
/** A product carries the "New" badge for this long. */
export const NEW_FOR_DAYS = 14;

/** Where the current low-stock level comes from (admin settings in the app). */
export interface StockPolicy {
  lowStockThreshold(): Promise<number>;
}

export const lowStockOf = (policy?: StockPolicy) =>
  policy?.lowStockThreshold() ?? Promise.resolve(LOW_STOCK_THRESHOLD);

const stringList = z.preprocess(
  (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]),
  z.array(z.string().trim().min(1).max(30)).max(20),
);

const cents = z.coerce.number().int().min(0).max(10_000_000);

export const listProductsQuerySchema = z
  .strictObject({
    category: z.string().trim().min(1).max(100).optional(),
    q: z.string().trim().min(1).max(100).optional(),
    size: stringList,
    color: stringList,
    min: cents.optional(),
    max: cents.optional(),
    inStock: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    /** Only products with a sale running now. */
    sale: z
      .enum(['true', 'false'])
      .transform((v) => v === 'true')
      .optional(),
    sort: z.enum(PRODUCT_SORTS).default('newest'),
    page: z.coerce.number().int().min(1).max(1000).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(24),
  })
  .refine((q) => q.min === undefined || q.max === undefined || q.min <= q.max, {
    message: 'min must be less than or equal to max',
    path: ['min'],
  });

export type ListProductsQuery = z.output<typeof listProductsQuerySchema>;

export const productSlugParamsSchema = z.strictObject({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(150)
    .regex(/^[a-z0-9-]+$/),
});

const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

/** Letter sizes in wearing order, then numeric sizes, then anything else A-Z. */
export function sortSizes(sizes: string[]): string[] {
  const rank = (s: string) => {
    const i = SIZE_ORDER.indexOf(s.toUpperCase());
    if (i !== -1) return [0, i, ''] as const;
    if (/^\d+(\.\d+)?$/.test(s)) return [1, Number(s), ''] as const;
    return [2, 0, s.toLowerCase()] as const;
  };
  return [...sizes].sort((a, b) => {
    const [ga, na, sa] = rank(a);
    const [gb, nb, sb] = rank(b);
    return ga - gb || na - nb || sa.localeCompare(sb);
  });
}

const slugs = (max: number) =>
  z
    .string()
    .trim()
    .min(1)
    .transform((v) => [...new Set(v.split(',').map((s) => s.trim()))])
    .pipe(
      z
        .array(
          z
            .string()
            .min(1)
            .max(150)
            .regex(/^[a-z0-9-]+$/),
        )
        .min(1)
        .max(max),
    );

/** Wishlist and recently viewed send at most 24 slugs, comma-separated. */
export const productCardsQuerySchema = z.strictObject({ slugs: slugs(24) });

/** The products a shopper opened last, newest first. */
export const recommendationsQuerySchema = z.strictObject({ recent: slugs(8) });
