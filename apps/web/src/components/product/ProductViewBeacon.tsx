'use client';

import { useEffect } from 'react';
import { CONSENT_EVENT } from '@/lib/consent';
import { trackProductView } from '@/lib/product-view';

/** Counts this product page view for the admin's "Most viewed" (with permission). */
export function ProductViewBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const track = () => trackProductView(slug);
    track();
    window.addEventListener(CONSENT_EVENT, track);
    return () => window.removeEventListener(CONSENT_EVENT, track);
  }, [slug]);
  return null;
}
