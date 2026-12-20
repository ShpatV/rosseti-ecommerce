import type { NextConfig } from 'next';
import { imageLoaderConfig } from './src/lib/image-config';

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "img-src 'self' data: https:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self' 'unsafe-inline'",
      `connect-src 'self' ${apiUrl}`,
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; '),
  },
];

const imageHosts = (process.env.IMAGE_REMOTE_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  images: {
    // Cloudflare resizing in prod, the built-in Next optimizer locally.
    ...imageLoaderConfig(process.env.NEXT_PUBLIC_IMAGE_CDN),
    formats: ['image/avif', 'image/webp'],
    qualities: [80, 85, 90],
    deviceSizes: [360, 480, 640, 750, 828, 1080, 1280, 1600, 1920],
    imageSizes: [64, 128, 256],
    minimumCacheTTL: 60 * 60 * 24 * 30,
    remotePatterns: imageHosts.map((hostname) => ({ protocol: 'https' as const, hostname })),
  },
  output: 'standalone',
  poweredByHeader: false,
  experimental: {
    // Keep visited pages in the client router for 30 s (back/forward between
    // categories is instant) and fetch a page's full data when a link is hovered.
    staleTimes: { dynamic: 30, static: 300 },
    dynamicOnHover: true,
  },
  reactStrictMode: true,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
