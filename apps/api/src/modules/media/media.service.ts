import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '../../db/client.js';
import { setRlsContext } from '../../db/rls.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { StaffActor } from '../admin/admin-orders.service.js';
import { processImage } from './image-processing.js';
import type { MediaStorage } from './media-storage.js';

export class MediaService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly storage: MediaStorage,
    private readonly audit: AuditRepository,
  ) {}

  /** Clean, store and audit one product photo. Returns its public URL. */
  async uploadProductImage(actor: StaffActor, file: Buffer, originalName: string) {
    const image = await processImage(file);
    const key = `products/${randomUUID()}.webp`;
    await this.storage.put(key, image.buffer, image.contentType);
    const url = this.storage.url(key);
    await this.prisma.$transaction(async (tx) => {
      await setRlsContext(tx, { role: actor.role === 'ADMIN' ? 'admin' : 'staff' });
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'media.upload',
        entity: 'Media',
        entityId: key,
        data: {
          originalName: originalName.slice(0, 200),
          bytes: image.buffer.length,
          width: image.width,
          height: image.height,
        },
      });
    });
    return {
      url,
      width: image.width,
      height: image.height,
      /** What the compression saved, for the note in the admin. */
      originalBytes: file.length,
      bytes: image.buffer.length,
    };
  }
}
