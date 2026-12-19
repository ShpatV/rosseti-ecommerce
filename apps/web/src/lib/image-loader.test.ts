import imageLoader, { IMAGE_QUALITY } from './image-loader';

describe('imageLoader', () => {
  const original = process.env.NEXT_PUBLIC_IMAGE_CDN;
  afterEach(() => {
    process.env.NEXT_PUBLIC_IMAGE_CDN = original;
  });

  it('uses Cloudflare image resizing with auto AVIF/WebP when a CDN is configured', () => {
    process.env.NEXT_PUBLIC_IMAGE_CDN = 'https://rosseti-ks.com';

    expect(imageLoader({ src: 'https://media.rosseti-ks.com/p/tee.jpg', width: 640 })).toBe(
      `https://rosseti-ks.com/cdn-cgi/image/width=640,quality=${IMAGE_QUALITY},format=auto,fit=scale-down,metadata=none/https://media.rosseti-ks.com/p/tee.jpg`,
    );
  });

  it('keeps high quality by default and allows an explicit override', () => {
    process.env.NEXT_PUBLIC_IMAGE_CDN = 'https://rosseti-ks.com';

    expect(IMAGE_QUALITY).toBeGreaterThanOrEqual(80);
    expect(imageLoader({ src: '/a.jpg', width: 320, quality: 90 })).toContain('quality=90');
  });

  it('falls back to the built-in Next.js optimizer locally', () => {
    delete process.env.NEXT_PUBLIC_IMAGE_CDN;

    expect(imageLoader({ src: '/placeholder.svg', width: 640 })).toBe(
      `/_next/image?url=%2Fplaceholder.svg&w=640&q=${IMAGE_QUALITY}`,
    );
  });
});
