import sharp from 'sharp';
import { AppError } from '../../lib/errors.js';

export class UnsupportedImageError extends AppError {
  readonly statusCode = 415;
  readonly code = 'UNSUPPORTED_IMAGE';
  constructor(message = 'Upload a JPEG, PNG, WebP, AVIF or HEIC photo') {
    super(message);
  }
}

/** Photo formats only: no SVG (scripts), GIF, TIFF or PDF, whatever the file name says. */
const ACCEPTED = new Set(['jpeg', 'png', 'webp', 'avif', 'heif']);
/** Longest side of the stored master. The CDN makes every smaller size from it. */
export const MAX_EDGE = 2400;
/** Looks the same as the original on clothes and fabric, at a fraction of the size. */
export const MASTER_QUALITY = 82;
/** 50 megapixels: above any camera photo, below a decompression bomb. */
const MAX_PIXELS = 50_000_000;

export interface ProcessedImage {
  buffer: Buffer;
  width: number;
  height: number;
  contentType: 'image/webp';
}

/**
 * Turns an upload into a clean master: format checked from the bytes, upright
 * (EXIF orientation applied), at most 2400px, metadata such as GPS stripped,
 * compressed WebP. Delivery (AVIF/WebP at q80 per size) happens at the CDN.
 */
export async function processImage(input: Buffer): Promise<ProcessedImage> {
  const options = { limitInputPixels: MAX_PIXELS, failOn: 'error' as const };
  let format: string | undefined;
  try {
    ({ format } = await sharp(input, options).metadata());
  } catch {
    throw new UnsupportedImageError();
  }
  if (!format || !ACCEPTED.has(format)) throw new UnsupportedImageError();

  try {
    const { data, info } = await sharp(input, options)
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: MASTER_QUALITY, effort: 5, smartSubsample: true })
      .toBuffer({ resolveWithObject: true });
    return { buffer: data, width: info.width, height: info.height, contentType: 'image/webp' };
  } catch {
    throw new UnsupportedImageError('This photo could not be read. Try exporting it again.');
  }
}
