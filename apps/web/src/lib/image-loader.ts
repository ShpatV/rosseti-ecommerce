/**
 * Image delivery: compress hard, keep it looking sharp.
 *
 * Production: originals live in Cloudflare R2 and are resized at the edge by
 * Cloudflare Image Resizing, which picks AVIF or WebP per browser
 * (format=auto), strips metadata and caches every size at the CDN. Our web
 * servers never spend CPU on images.
 * Local/dev: falls back to the built-in Next.js optimizer.
 *
 * Quality 80 is visually lossless for apparel photos in AVIF/WebP at a
 * fraction of the JPEG size; product zoom can pass 90.
 */
export const IMAGE_QUALITY = 80;

interface LoaderArgs {
  src: string;
  width: number;
  quality?: number;
}

export default function imageLoader({ src, width, quality }: LoaderArgs): string {
  const q = quality ?? IMAGE_QUALITY;
  const cdn = process.env.NEXT_PUBLIC_IMAGE_CDN;
  if (cdn) {
    const options = `width=${width},quality=${q},format=auto,fit=scale-down,metadata=none`;
    return `${cdn.replace(/\/$/, '')}/cdn-cgi/image/${options}/${src.replace(/^\//, '')}`;
  }
  return `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=${q}`;
}
