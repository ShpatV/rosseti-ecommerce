import type { PrismaClient } from '../../db/client.js';
import { NotFoundError, StaleEditError } from '../../lib/errors.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import { DEFAULT_PAGES } from './pages.defaults.js';
import type { PagesRepository } from './pages.repository.js';
import { INFO_PAGE_SLUGS, type InfoPageSlug, type SavePageInput } from './pages.schemas.js';

export interface AdminPage {
  slug: InfoPageSlug;
  titleEn: string;
  titleSq: string;
  bodyEn: string;
  bodySq: string;
  published: boolean;
  /** 0 while the built-in text is showing. */
  version: number;
  edited: boolean;
  updatedAt: Date | null;
}

const isUniqueViolation = (err: unknown) =>
  typeof err === 'object' && err !== null && (err as { code?: string }).code === 'P2002';

export class PagesService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: PagesRepository,
    private readonly audit: AuditRepository,
  ) {}

  private toAdmin(
    slug: InfoPageSlug,
    row: Awaited<ReturnType<PagesRepository['find']>>,
  ): AdminPage {
    if (!row) {
      return {
        slug,
        ...DEFAULT_PAGES[slug],
        published: true,
        version: 0,
        edited: false,
        updatedAt: null,
      };
    }
    return {
      slug,
      titleEn: row.titleEn,
      titleSq: row.titleSq,
      bodyEn: row.bodyEn,
      bodySq: row.bodySq,
      published: row.published,
      version: row.version,
      edited: true,
      updatedAt: row.updatedAt,
    };
  }

  async listAll(): Promise<AdminPage[]> {
    const rows = new Map((await this.repo.all()).map((r) => [r.slug, r]));
    return INFO_PAGE_SLUGS.map((slug) => this.toAdmin(slug, rows.get(slug) ?? null));
  }

  async get(slug: InfoPageSlug): Promise<AdminPage> {
    return this.toAdmin(slug, await this.repo.find(slug));
  }

  /** Published pages in one language, in footer order. */
  async listPublic(locale: 'en' | 'sq') {
    return (await this.listAll())
      .filter((p) => p.published)
      .map((p) => ({ slug: p.slug, title: locale === 'sq' ? p.titleSq : p.titleEn }));
  }

  async getPublic(slug: InfoPageSlug, locale: 'en' | 'sq') {
    const p = await this.get(slug);
    if (!p.published) throw new NotFoundError('Page not found');
    return {
      slug,
      title: locale === 'sq' ? p.titleSq : p.titleEn,
      body: locale === 'sq' ? p.bodySq : p.bodyEn,
      updatedAt: p.updatedAt,
    };
  }

  /** Optimistic locking: the save must name the version it was made from. */
  async save(actor: Actor, slug: InfoPageSlug, input: SavePageInput): Promise<AdminPage> {
    const { version, ...data } = input;
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row =
          version === 0
            ? await this.repo.insert(tx, slug, data, actor.id)
            : await this.repo.update(tx, slug, version, data, actor.id);
        if (!row) throw new StaleEditError();
        await this.audit.record(tx, {
          actorId: actor.id,
          action: 'page.update',
          entity: 'InfoPage',
          entityId: slug,
          data: { version: row.version, published: row.published },
        });
        return this.toAdmin(slug, row);
      });
    } catch (err) {
      if (isUniqueViolation(err)) throw new StaleEditError();
      throw err;
    }
  }
}
