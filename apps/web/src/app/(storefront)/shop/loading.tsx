import { ProductGridSkeleton } from '@/components/catalog/ProductGridSkeleton';

export default function Loading() {
  return (
    <div className="container" style={{ paddingTop: 'var(--space-16)' }}>
      <ProductGridSkeleton />
    </div>
  );
}
