import { claimVersion } from '../../db/versioned.js';
import type { PrismaClient } from '../../db/client.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { BannersRepository } from './banners.repository.js';
import type { CreateBannerInput, UpdateBannerInput } from './banners.schemas.js';

const toDates = <T extends { startsAt?: string | null; endsAt?: string | null }>(b: T) => ({
  ...b,
  ...(b.startsAt !== undefined ? { startsAt: b.startsAt ? new Date(b.startsAt) : null } : {}),
  ...(b.endsAt !== undefined ? { endsAt: b.endsAt ? new Date(b.endsAt) : null } : {}),
});

export class BannersService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: BannersRepository,
    private readonly audit: AuditRepository,
  ) {}

  /** Live banners in the shopper's language: Albanian text where filled in, else English. */
  async live(placement: 'HERO' | 'PROMO' | 'ANNOUNCEMENT', locale: 'en' | 'sq' = 'en') {
    const rows = await this.repo.listLive(placement, new Date());
    return rows.map(({ titleSq, subtitleSq, ctaLabelSq, altSq, ...b }) =>
      locale === 'sq'
        ? {
            ...b,
            title: titleSq || b.title,
            subtitle: subtitleSq || b.subtitle,
            ctaLabel: ctaLabelSq || b.ctaLabel,
            alt: altSq || b.alt,
          }
        : b,
    );
  }

  listAll() {
    return this.repo.listAll();
  }

  create(actor: Actor, input: CreateBannerInput) {
    return this.prisma.$transaction(async (tx) => {
      const b = await this.repo.create(tx, toDates(input));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'banner.create',
        entity: 'Banner',
        entityId: b.id,
        data: { placement: b.placement, title: b.title },
      });
      return b;
    });
  }

  update(actor: Actor, id: string, input: UpdateBannerInput) {
    const { version, ...changes } = input;
    return this.prisma.$transaction(async (tx) => {
      await claimVersion(tx, 'banner', id, version);
      const b = await this.repo.update(tx, id, toDates(changes));
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'banner.update',
        entity: 'Banner',
        entityId: id,
        data: { fields: Object.keys(changes) },
      });
      return b;
    });
  }

  remove(actor: Actor, id: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.repo.delete(tx, id);
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'banner.delete',
        entity: 'Banner',
        entityId: id,
      });
    });
  }
}
