import type { MetadataRoute } from 'next';

/** Installable storefront: brand colours and icon on the home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Rosseti — Elegant menswear',
    short_name: 'Rosseti',
    start_url: '/',
    display: 'standalone',
    background_color: '#f5efe5',
    theme_color: '#4a3428',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' }],
  };
}
