import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';

/** Where product photos live. Keys look like `products/<uuid>.webp`. */
export interface MediaStorage {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  /** Public URL for a stored key. */
  url(key: string): string;
}

export const MEDIA_KEY = /^products\/[0-9a-f-]{36}\.webp$/;

const joinUrl = (base: string, key: string) => `${base.replace(/\/$/, '')}/${key}`;

/** Local disk, served by the API under /media. For development and single-server setups. */
export class LocalMediaStorage implements MediaStorage {
  readonly root: string;
  constructor(
    root: string,
    private readonly publicBase = '/media',
  ) {
    this.root = resolve(root);
  }

  private path(key: string): string {
    if (!MEDIA_KEY.test(key)) throw new Error('Invalid media key');
    const full = resolve(join(this.root, key));
    if (!full.startsWith(this.root + sep)) throw new Error('Invalid media key');
    return full;
  }

  async put(key: string, body: Buffer): Promise<void> {
    const full = this.path(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body, { flag: 'wx' }); // never overwrite
  }

  /** Null when the key is invalid or the file does not exist. */
  async read(key: string): Promise<Buffer | null> {
    if (!MEDIA_KEY.test(key)) return null;
    try {
      return await readFile(this.path(key));
    } catch {
      return null;
    }
  }

  url(key: string): string {
    return joinUrl(this.publicBase, key);
  }
}

/** Cloudflare R2 (or any S3-compatible bucket), served from its public/CDN domain. */
export class S3MediaStorage implements MediaStorage {
  constructor(
    private readonly client: S3Client,
    private readonly bucket: string,
    private readonly publicBase: string,
  ) {}

  static fromConfig(c: {
    endpoint: string;
    region: string;
    bucket: string;
    accessKeyId: string;
    secretAccessKey: string;
    publicBase: string;
  }) {
    const client = new S3Client({
      endpoint: c.endpoint,
      region: c.region,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
    });
    return new S3MediaStorage(client, c.bucket, c.publicBase);
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  url(key: string): string {
    return joinUrl(this.publicBase, key);
  }
}
