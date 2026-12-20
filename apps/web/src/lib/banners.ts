import { api } from './api';
import type { Locale } from '@/i18n/config';

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  alt: string | null;
  /** Focus point in percent: crops keep this spot in view. */
  focusX?: number;
  focusY?: number;
}

export type Placement = 'HERO' | 'PROMO' | 'ANNOUNCEMENT';

/** Never let a marketing fetch take the page down: fall back to no banners. */
export const getBanners = (placement: Placement, locale: Locale = 'en') =>
  api<Banner[]>(`/v1/banners?placement=${placement}&locale=${locale}`, {
    next: { revalidate: 60 },
  } as RequestInit).catch(() => [] as Banner[]);

/** CSS object-position for a banner's focus point (undefined: the section's default). */
export const focusPosition = (b?: Pick<Banner, 'focusX' | 'focusY'> | null) =>
  b && (b.focusX !== undefined || b.focusY !== undefined)
    ? `${b.focusX ?? 50}% ${b.focusY ?? 50}%`
    : undefined;
