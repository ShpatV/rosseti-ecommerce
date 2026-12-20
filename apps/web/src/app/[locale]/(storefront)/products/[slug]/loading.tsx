import { ProductSkeleton } from '@/components/product/ProductSkeleton';

/** Shown while a product loads: the page's shape, so nothing jumps when it arrives. */
export default function Loading() {
  return <ProductSkeleton />;
}
