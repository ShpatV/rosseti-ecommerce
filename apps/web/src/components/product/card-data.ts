import type { ProductSummary } from '@/lib/catalog';
import type { ProductCardData } from './ProductCard';

/** A product from the API as the card shows it. */
export const cardData = (p: ProductSummary): ProductCardData => ({
  slug: p.slug,
  name: p.name,
  priceCents: p.priceCents,
  wasPriceCents: p.wasPriceCents,
  isNew: p.isNew,
  imageUrl: p.imageUrl ?? '/placeholder.svg',
  hoverImageUrl: p.hoverImageUrl ?? undefined,
  inStock: p.inStock,
  colors: p.colors,
});
