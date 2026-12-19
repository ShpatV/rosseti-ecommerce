/**
 * Which image loader the build uses. With a CDN (production) every size is
 * made by Cloudflare Image Resizing via image-loader.ts. Without one, Next's
 * built-in optimizer serves AVIF/WebP from /_next/image; a custom loader
 * would switch that route off, so it is only set when a CDN exists.
 */
export function imageLoaderConfig(cdn: string | undefined) {
  return cdn ? { loader: 'custom' as const, loaderFile: './src/lib/image-loader.ts' } : {};
}
