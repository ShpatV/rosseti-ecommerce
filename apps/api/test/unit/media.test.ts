import { describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { processImage, UnsupportedImageError } from '../../src/modules/media/image-processing.js';

const jpeg = (width: number, height: number, withExif = false) => {
  let img = sharp({
    create: { width, height, channels: 3, background: { r: 20, g: 30, b: 60 } },
  }).jpeg({ quality: 90 });
  if (withExif) {
    img = img.withExif({
      IFD0: { Make: 'TestCam', Artist: 'Someone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 39/1 0/1' },
    });
  }
  return img.toBuffer();
};

describe('processImage', () => {
  it('stores a high-quality WebP master without camera metadata', async () => {
    const out = await processImage(await jpeg(800, 1000, true));
    const meta = await sharp(out.buffer).metadata();
    expect(meta.format).toBe('webp');
    expect(meta.exif).toBeUndefined();
    expect(out).toMatchObject({ width: 800, height: 1000, contentType: 'image/webp' });
  });

  it('shrinks very large photos but never enlarges small ones', async () => {
    const big = await processImage(await jpeg(4000, 5000));
    expect(Math.max(big.width, big.height)).toBe(2400);
    expect(big.height).toBe(2400);
    const small = await processImage(await jpeg(300, 400));
    expect(small).toMatchObject({ width: 300, height: 400 });
  });

  it('compresses a detailed photo to a small part of its size', async () => {
    // Noise over a gradient: harder to compress than any real photo of clothes.
    const photo = await sharp({
      create: {
        width: 900,
        height: 1200,
        channels: 3,
        background: '#8a6642',
        noise: { type: 'gaussian', mean: 128, sigma: 12 },
      },
    })
      .png()
      .toBuffer();
    const out = await processImage(photo);
    expect(out.buffer.length).toBeLessThan(photo.length / 4);
    expect(out).toMatchObject({ width: 900, height: 1200 });
  });

  it('accepts PNG and WebP', async () => {
    const png = await sharp({
      create: { width: 40, height: 40, channels: 4, background: '#fff' },
    })
      .png()
      .toBuffer();
    expect((await processImage(png)).contentType).toBe('image/webp');
  });

  it('refuses anything that is not a photo, whatever the file claims to be', async () => {
    await expect(processImage(Buffer.from('<?php echo 1; ?>'))).rejects.toBeInstanceOf(
      UnsupportedImageError,
    );
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><script>alert(1)</script></svg>',
    );
    await expect(processImage(svg)).rejects.toBeInstanceOf(UnsupportedImageError);
    const gif = await sharp({
      create: { width: 10, height: 10, channels: 3, background: '#000' },
    })
      .gif()
      .toBuffer();
    await expect(processImage(gif)).rejects.toBeInstanceOf(UnsupportedImageError);
  });

  it('refuses decompression bombs', async () => {
    const huge = await sharp({
      create: { width: 12000, height: 12000, channels: 3, background: '#000' },
    })
      .png({ compressionLevel: 9 })
      .toBuffer();
    await expect(processImage(huge)).rejects.toBeInstanceOf(UnsupportedImageError);
  });
});
