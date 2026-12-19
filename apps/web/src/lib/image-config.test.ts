import { imageLoaderConfig } from './image-config';

describe('imageLoaderConfig', () => {
  it('uses Cloudflare resizing through the custom loader when a CDN is set', () => {
    expect(imageLoaderConfig('https://rosseti-ks.com')).toEqual({
      loader: 'custom',
      loaderFile: './src/lib/image-loader.ts',
    });
  });

  it('keeps the built-in AVIF/WebP optimizer (and its /_next/image route) without one', () => {
    // A custom loader switches /_next/image off, so locally we must not set it.
    expect(imageLoaderConfig(undefined)).toEqual({});
    expect(imageLoaderConfig('')).toEqual({});
  });
});
