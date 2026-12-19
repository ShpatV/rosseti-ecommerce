import { api } from './api';

export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  ctaLabel: string | null;
  ctaHref: string | null;
  imageUrl: string | null;
  mobileImageUrl: string | null;
  alt: string | null;
}

export type Placement = 'HERO' | 'PROMO' | 'ANNOUNCEMENT';

/** Never let a marketing fetch take the page down: fall back to no banners. */
export const getBanners = (placement: Placement) =>
  api<Banner[]>(`/v1/banners?placement=${placement}`, {
    next: { revalidate: 60 },
  } as RequestInit).catch(() => [] as Banner[]);
