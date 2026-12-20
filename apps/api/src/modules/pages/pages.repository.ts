import type { PrismaClient, TransactionClient } from '../../db/client.js';
import type { InfoPageSlug, SavePageInput } from './pages.schemas.js';

type PageData = Omit<SavePageInput, 'version'>;

/** Only this repository touches InfoPage rows. */
export class PagesRepository {
  constructor(private readonly prisma: PrismaClient) {}

  all() {
    return this.prisma.infoPage.findMany();
  }

  find(slug: InfoPageSlug) {
    return this.prisma.infoPage.findUnique({ where: { slug } });
  }

  /** First edit of a page: fails on the primary key if someone else got there first. */
  insert(tx: TransactionClient, slug: InfoPageSlug, data: PageData, actorId: string) {
    return tx.infoPage.create({ data: { slug, ...data, version: 1, updatedById: actorId } });
  }

  /** Conditional on the version the editor loaded: 0 rows means a newer save won. */
  async update(
    tx: TransactionClient,
    slug: InfoPageSlug,
    version: number,
    data: PageData,
    actorId: string,
  ) {
    const { count } = await tx.infoPage.updateMany({
      where: { slug, version },
      data: { ...data, version: { increment: 1 }, updatedById: actorId },
    });
    return count === 1 ? tx.infoPage.findUniqueOrThrow({ where: { slug } }) : null;
  }
}
