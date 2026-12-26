import type { PrismaClient } from '../../db/client.js';
import { StaleEditError } from '../../lib/errors.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { HomeRepository } from './home.repository.js';
import {
  DEFAULT_SECTIONS,
  storedSectionsSchema,
  withNewSections,
  type HomeSection,
  type SaveHomeInput,
} from './home.schemas.js';

export class HomeService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: HomeRepository,
    private readonly audit: AuditRepository,
  ) {}

  /** The saved layout, or the defaults (version 0) before the first save. */
  async layout(): Promise<{ version: number; sections: HomeSection[] }> {
    const row = await this.repo.find();
    if (!row) return { version: 0, sections: DEFAULT_SECTIONS };
    const parsed = storedSectionsSchema.safeParse(row.sections);
    return {
      version: row.version,
      sections: parsed.success ? withNewSections(parsed.data) : DEFAULT_SECTIONS,
    };
  }

  /** What the storefront renders: visible sections in order, headings in the shopper's language. */
  async publicLayout(locale: 'en' | 'sq') {
    const { sections } = await this.layout();
    return {
      sections: sections
        .filter((s) => s.enabled)
        .map((s) => ({
          key: s.key,
          title: (locale === 'sq' ? s.titleSq || s.titleEn : s.titleEn) || null,
        })),
    };
  }

  async save(actor: Actor, input: SaveHomeInput) {
    const sections = input.sections.map((s) => ({
      key: s.key,
      enabled: s.enabled,
      titleEn: s.titleEn || null,
      titleSq: s.titleSq || null,
    }));
    await this.prisma.$transaction(async (tx) => {
      const ok =
        input.version === 0
          ? await this.repo.create(tx, sections)
          : await this.repo.update(tx, input.version, sections);
      if (!ok) throw new StaleEditError();
      await this.audit.record(tx, {
        actorId: actor.id,
        action: 'home.update',
        entity: 'HomePage',
        entityId: '1',
        data: { order: sections.map((s) => `${s.key}${s.enabled ? '' : ' (hidden)'}`) },
      });
    });
    return this.layout();
  }
}
