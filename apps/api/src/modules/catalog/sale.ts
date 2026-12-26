import type { Prisma } from '../../db/client.js';

/** What decides a product's price right now. */
export interface SaleFields {
  priceCents: number;
  salePriceCents: number | null;
  saleStartsAt: Date | null;
  saleEndsAt: Date | null;
}

export const SALE_SELECT = {
  priceCents: true,
  salePriceCents: true,
  saleStartsAt: true,
  saleEndsAt: true,
} satisfies Prisma.ProductSelect;

export interface CurrentPrice {
  /** What the shopper pays. */
  priceCents: number;
  /** The regular price while a sale runs, else null. */
  wasPriceCents: number | null;
}

export const isOnSale = (p: SaleFields, now = new Date()) =>
  p.salePriceCents !== null &&
  (!p.saleStartsAt || p.saleStartsAt <= now) &&
  (!p.saleEndsAt || p.saleEndsAt > now);

/**
 * The one place that decides a price: shop pages, bag and checkout all use it.
 * A size with its own price gets the same share off as the product.
 */
export function priceNow(
  p: SaleFields,
  variantPriceCents: number | null = null,
  now = new Date(),
): CurrentPrice {
  const regular = variantPriceCents ?? p.priceCents;
  if (!isOnSale(p, now)) return { priceCents: regular, wasPriceCents: null };
  const sale =
    variantPriceCents === null
      ? p.salePriceCents!
      : Math.floor((variantPriceCents * p.salePriceCents!) / p.priceCents);
  return sale < regular
    ? { priceCents: sale, wasPriceCents: regular }
    : { priceCents: regular, wasPriceCents: null };
}

/** The same rule as isOnSale, for queries. */
export const onSaleWhere = (now: Date): Prisma.ProductWhereInput => ({
  salePriceCents: { not: null },
  AND: [
    { OR: [{ saleStartsAt: null }, { saleStartsAt: { lte: now } }] },
    { OR: [{ saleEndsAt: null }, { saleEndsAt: { gt: now } }] },
  ],
});

/** Products whose current price is inside the range. */
export const priceNowWhere = (
  range: { gte?: number; lte?: number },
  now: Date,
): Prisma.ProductWhereInput => ({
  OR: [
    { AND: [onSaleWhere(now), { salePriceCents: range }] },
    { NOT: onSaleWhere(now), priceCents: range },
  ],
});
