import { api } from './api';

export interface PublicShopProfile {
  name: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
}

/** Shop details from Admin > Settings, cached 60s like the rest of the catalog. */
export const getShopProfileSafe = () =>
  api<PublicShopProfile>('/v1/settings/shop', { next: { revalidate: 60 } } as RequestInit).catch(
    () => null,
  );

/** "tel:+38349123456" */
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
