import { api } from './api';

export interface PublicShopProfile {
  name: string;
  address?: string | null;
  city?: string | null;
  /** Opening hours, e.g. "10:00 – 22:00". Shown only when the admin has set them. */
  hours?: string | null;
  phone?: string | null;
  email?: string | null;
  website?: string | null;
  instagram?: string | null;
  facebook?: string | null;
  /** International number for "Ask on WhatsApp"; hidden until set. */
  whatsapp?: string | null;
}

/** Shop details from Admin > Settings, cached 60s like the rest of the catalog. */
export const getShopProfileSafe = () =>
  api<PublicShopProfile>('/v1/settings/shop', { next: { revalidate: 60 } } as RequestInit).catch(
    () => null,
  );

/** Google Maps search for the store; needs no key and opens the app on phones. */
export function mapLink(shop?: PublicShopProfile | null) {
  const place = [
    shop?.name || 'Rosseti',
    shop?.address || 'Albi Mall',
    shop?.city || 'Prishtinë',
  ].join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`;
}

/** "tel:+38349123456" */
export const telLink = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;
