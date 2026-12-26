import { Prisma, type PrismaClient, type TransactionClient } from '../../db/client.js';
import type { AnswerInput } from './assistant.schemas.js';
import type { ProductQuery } from './product-query.js';

/** Guards the table against a flood of nonsense; far above what a shop collects. */
const MAX_MISSES = 5000;
const MAX_READINGS = 5000;
const KEEP_DAYS = 90;
/** The shop's day, so limits start again at midnight in Kosovo. */
const TODAY = Prisma.sql`(now() AT TIME ZONE 'Europe/Belgrade')::date`;

/** What Gemini understood of a question, kept for the next shopper who asks it. */
export type SavedReading = { answerId: string } | { query: ProductQuery };

/** Only this repository touches the Assistant tables. */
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

  /** All answers, kept still until the transaction ends. */
  async lockAll(tx: TransactionClient) {
    await tx.$executeRaw`LOCK TABLE "AssistantAnswer" IN SHARE ROW EXCLUSIVE MODE`;
    return tx.assistantAnswer.findMany();
  }

  setWordings(
    tx: TransactionClient,
    id: string,
    data: { wordingsEn: string[]; wordingsSq: string[] },
  ) {
    return tx.assistantAnswer.update({
      where: { id },
      data: { ...data, version: { increment: 1 } },
    });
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

  readings() {
    return this.prisma.assistantReading.findMany({
      orderBy: [{ count: 'desc' }, { lastAt: 'desc' }],
      take: MAX_READINGS,
    });
  }

  /** What Gemini understood last time, and counts this one. */
  async reuseReading(key: string): Promise<SavedReading | null> {
    const [row] = await this.prisma.assistantReading.updateManyAndReturn({
      where: { key },
      data: { count: { increment: 1 }, lastAt: new Date() },
    });
    if (!row) return null;
    return row.answerId
      ? { answerId: row.answerId }
      : { query: row.query as unknown as ProductQuery };
  }

  async saveReading(
    row: { key: string; question: string; locale: string },
    reading: SavedReading,
  ): Promise<void> {
    await this.prisma.assistantReading.deleteMany({
      where: { lastAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } },
    });
    if ((await this.prisma.assistantReading.count()) >= MAX_READINGS) return;
    const data =
      'answerId' in reading
        ? { answerId: reading.answerId, query: Prisma.DbNull }
        : { answerId: null, query: { ...reading.query } as Prisma.InputJsonObject };
    await this.prisma.assistantReading.upsert({
      where: { key: row.key },
      create: { ...row, ...data },
      update: data,
    });
  }

  async forgetReading(key: string): Promise<void> {
    await this.prisma.assistantReading.deleteMany({ where: { key } });
  }

  /** Questions that now belong to a saved answer. */
  async settle(tx: TransactionClient, keys: string[]): Promise<void> {
    await tx.assistantMiss.deleteMany({ where: { key: { in: keys } } });
    await tx.assistantReading.deleteMany({ where: { key: { in: keys } } });
  }

  /**
   * Takes one Gemini question from today's and this month's allowance, or refuses.
   * One at a time (advisory lock), so shoppers asking together cannot pass a limit.
   */
  takeAiQuestion(visitor: string | null, limits: { visitorDay: number; month: number }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('assistant-ai-use'))`;
      const [row] = await tx.$queryRaw<{ month: number; visitor: number }[]>`
        SELECT
          coalesce(sum("count") FILTER (WHERE "visitor" = '*'), 0)::int AS "month",
          coalesce(sum("count") FILTER (WHERE "visitor" = ${visitor} AND "day" = ${TODAY}), 0)::int AS "visitor"
        FROM "AssistantAiUse" WHERE "day" >= date_trunc('month', ${TODAY})::date`;
      if (row!.month >= limits.month) return 'month' as const;
      if (visitor && row!.visitor >= limits.visitorDay) return 'visitor' as const;
      // Visitors are only needed today.
      await tx.$executeRaw`DELETE FROM "AssistantAiUse" WHERE "visitor" <> '*' AND "day" < ${TODAY}`;
      for (const v of visitor ? ['*', visitor] : ['*']) {
        await tx.$executeRaw`
          INSERT INTO "AssistantAiUse" ("day", "visitor", "count") VALUES (${TODAY}, ${v}, 1)
          ON CONFLICT ("day", "visitor") DO UPDATE SET "count" = "AssistantAiUse"."count" + 1`;
      }
      return 'ok' as const;
    });
  }

  async aiQuestionsThisMonth(): Promise<number> {
    const [row] = await this.prisma.$queryRaw<{ used: number }[]>`
      SELECT coalesce(sum("count"), 0)::int AS "used" FROM "AssistantAiUse"
      WHERE "visitor" = '*' AND "day" >= date_trunc('month', ${TODAY})::date`;
    return row!.used;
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
