import sharp from 'sharp';
import { AppError } from '../../lib/errors.js';
import { processImage } from '../media/image-processing.js';

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_INSPIRATION = 3;

export class UnsupportedFileError extends AppError {
  readonly statusCode = 415;
  readonly code = 'UNSUPPORTED_FILE';
  constructor(
    readonly field: string,
    message: string,
  ) {
    super(message);
  }
  override toJSON() {
    return { ...super.toJSON(), field: this.field };
  }
}

export interface UploadedFile {
  kind: 'LOGO' | 'INSPIRATION';
  name: string;
  buffer: Buffer;
}
export interface StoredFile {
  kind: UploadedFile['kind'];
  originalName: string;
  contentType: string;
  content: Buffer;
  width: number | null;
  height: number | null;
}

const RASTER: Record<string, string> = {
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

/** Type from the bytes, never from the name or the browser's claim. */
async function logoType(b: Buffer) {
  if (b.subarray(0, 5).toString('latin1') === '%PDF-') {
    return { contentType: 'application/pdf', width: null, height: null };
  }
  const start = b
    .subarray(0, 4096)
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart();
  if (/^(<\?xml|<!--|<!DOCTYPE svg|<svg)/i.test(start)) {
    // Never rendered by the server; staff only see it inside <img>, where scripts cannot run.
    if (/<svg[\s>]/i.test(b.toString('utf8'))) {
      return { contentType: 'image/svg+xml', width: null, height: null };
    }
    return null;
  }
  try {
    const m = await sharp(b, { limitInputPixels: 50_000_000 }).metadata();
    const contentType = RASTER[m.format ?? ''];
    return contentType ? { contentType, width: m.width, height: m.height } : null;
  } catch {
    return null;
  }
}

/** Logos stay as sent (the embroiderer needs the original); photos are cleaned, GPS removed. */
export async function prepareFile(f: UploadedFile): Promise<StoredFile> {
  const originalName = f.name.replace(/[\p{Cc}/\\"]/gu, '_').slice(-120) || 'file';
  if (f.kind === 'LOGO') {
    const type = await logoType(f.buffer);
    if (!type)
      throw new UnsupportedFileError('logo', 'Send the logo as PNG, JPG, WebP, SVG or PDF');
    return { kind: f.kind, originalName, content: f.buffer, ...type };
  }
  try {
    const img = await processImage(f.buffer);
    return {
      kind: f.kind,
      originalName,
      contentType: img.contentType,
      content: img.buffer,
      width: img.width,
      height: img.height,
    };
  } catch {
    throw new UnsupportedFileError('inspiration', 'Send photos as JPG, PNG, WebP or HEIC');
  }
}
