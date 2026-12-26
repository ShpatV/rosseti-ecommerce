import type { PrismaClient, TransactionClient } from '../../db/client.js';
import type { AnswerInput } from './assistant.schemas.js';

/** Guards the table against a flood of nonsense; far above what a shop collects. */
const MAX_MISSES = 5000;
const KEEP_DAYS = 90;

/** Only this repository touches AssistantAnswer and AssistantMiss. */
export class AssistantRepository {
  constructor(private readonly prisma: PrismaClient) {}

  answers({ publishedOnly = false } = {}) {
    return this.prisma.assistantAnswer.findMany({
      where: publishedOnly ? { published: true } : {},
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    });
  }

  /** Colours and sizes that live products come in. */
  async variantVocabulary() {
    const rows = await this.prisma.productVariant.findMany({
      where: { product: { status: 'ACTIVE' } },
      distinct: ['color', 'size'],
      select: { color: true, size: true },
    });
    return {
      colors: [...new Set(rows.map((r) => r.color))].sort(),
      sizes: [...new Set(rows.map((r) => r.size))].sort(),
    };
  }

  /** Locks the table for the first load, so two clicks cannot add everything twice. */
  async lockEmpty(tx: TransactionClient): Promise<boolean> {
    await tx.$executeRaw`LOCK TABLE "AssistantAnswer" IN SHARE ROW EXCLUSIVE MODE`;
    return (await tx.assistantAnswer.count()) === 0;
  }

  createMany(tx: TransactionClient, data: (AnswerInput & { sortOrder: number })[]) {
    return tx.assistantAnswer.createMany({ data });
  }

  async create(tx: TransactionClient, data: AnswerInput) {
    const last = await tx.assistantAnswer.aggregate({ _max: { sortOrder: true } });
    return tx.assistantAnswer.create({
      data: { ...data, sortOrder: (last._max.sortOrder ?? 0) + 1 },
    });
  }

  /** Conditional on the version the editor loaded: null means a newer save won. */
  async update(tx: TransactionClient, id: string, version: number, data: AnswerInput) {
    const { count } = await tx.assistantAnswer.updateMany({
      where: { id, version },
      data: { ...data, version: { increment: 1 } },
    });
    return count ? tx.assistantAnswer.findUniqueOrThrow({ where: { id } }) : null;
  }

  async exists(tx: TransactionClient, id: string) {
    return (await tx.assistantAnswer.count({ where: { id } })) > 0;
  }

  /** Appends in the database, so it never overwrites an edit made meanwhile. */
  async addWording(tx: TransactionClient, id: string, locale: 'en' | 'sq', wording: string) {
    const field = locale === 'sq' ? 'wordingsSq' : 'wordingsEn';
    const { count } = await tx.assistantAnswer.updateMany({
      where: { id },
      data: { [field]: { push: wording }, version: { increment: 1 } },
    });
    return count > 0;
  }

  async remove(tx: TransactionClient, id: string) {
    return (await tx.assistantAnswer.deleteMany({ where: { id } })).count > 0;
  }

  misses() {
    return this.prisma.assistantMiss.findMany({
      orderBy: [{ count: 'desc' }, { lastAt: 'desc' }],
      take: 200,
    });
  }

  findMiss(tx: TransactionClient, id: string) {
    return tx.assistantMiss.findUnique({ where: { id } });
  }

  async removeMiss(tx: TransactionClient, id: string) {
    return (await tx.assistantMiss.deleteMany({ where: { id } })).count > 0;
  }

  /** Counts a repeated question instead of saving it again, and forgets old ones. */
  async recordMiss(key: string, question: string, locale: string): Promise<void> {
    await this.prisma.$executeRaw`
      DELETE FROM "AssistantMiss" WHERE "lastAt" < now() - make_interval(days => ${KEEP_DAYS}::int)`;
    await this.prisma.$executeRaw`
      INSERT INTO "AssistantMiss" ("id", "key", "question", "locale", "firstAt", "lastAt")
      SELECT gen_random_uuid(), ${key}, ${question}, ${locale}, now(), now()
      WHERE (SELECT count(*) FROM "AssistantMiss") < ${MAX_MISSES}
         OR EXISTS (SELECT 1 FROM "AssistantMiss" WHERE "key" = ${key})
      ON CONFLICT ("key") DO UPDATE SET "count" = "AssistantMiss"."count" + 1, "lastAt" = now()`;
  }
}
