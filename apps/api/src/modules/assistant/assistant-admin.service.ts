import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { csvCell, parseCsv } from '../../lib/csv.js';
import { BadRequestError, ConflictError, NotFoundError, StaleEditError } from '../../lib/errors.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { AssistantRepository } from './assistant.repository.js';
import { csvRowSchema, MAX_WORDINGS, type AnswerInput } from './assistant.schemas.js';
import { wordingsOf } from './matcher.js';
import { questionKey } from './text.js';
import { STARTER_ANSWERS } from './starters.js';

const CSV_COLUMNS = ['answer', 'language', 'question', 'note'];

/** Staff side of the assistant: saved answers and the questions it missed. */
export class AssistantAdminService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly repo: AssistantRepository,
    private readonly audit: AuditRepository,
  ) {}

  answers() {
    return this.repo.answers();
  }

  misses() {
    return this.repo.misses();
  }

  /** The first answers, once, while there are none. */
  loadStarters(actor: Actor) {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.repo.lockEmpty(tx))) throw new ConflictError('There are already answers.');
      const data = STARTER_ANSWERS.map(({ key: _key, ...a }, i) => ({ ...a, sortOrder: i }));
      const { count } = await this.repo.createMany(tx, data);
      await this.record(tx, actor, 'assistant.starters', 'all', { count });
      return { count };
    });
  }

  create(actor: Actor, { missId, ...data }: AnswerInput & { missId?: string }) {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.repo.create(tx, data);
      if (missId) await this.repo.removeMiss(tx, missId);
      await this.record(tx, actor, 'assistant.answer.create', row.id, { question: row.questionEn });
      return row;
    });
  }

  update(actor: Actor, id: string, { version, ...data }: AnswerInput & { version: number }) {
    return this.prisma.$transaction(async (tx) => {
      const row = await this.repo.update(tx, id, version, data);
      if (!row) {
        if (await this.repo.exists(tx, id)) throw new StaleEditError();
        throw new NotFoundError('Answer not found');
      }
      await this.record(tx, actor, 'assistant.answer.update', id, {
        question: row.questionEn,
        version: row.version,
        published: row.published,
      });
      return row;
    });
  }

  remove(actor: Actor, id: string) {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.repo.remove(tx, id))) throw new NotFoundError('Answer not found');
      await this.record(tx, actor, 'assistant.answer.delete', id);
    });
  }

  /** Teaches an existing answer the wording of a missed question. */
  teach(actor: Actor, missId: string, answerId: string, locale: 'en' | 'sq') {
    return this.prisma.$transaction(async (tx) => {
      const miss = await this.repo.findMiss(tx, missId);
      if (!miss) throw new NotFoundError('Question not found');
      const wording = miss.question.slice(0, 200);
      if (!(await this.repo.addWording(tx, answerId, locale, wording))) {
        throw new NotFoundError('Answer not found');
      }
      await this.repo.removeMiss(tx, missId);
      await this.record(tx, actor, 'assistant.answer.teach', answerId, { wording });
    });
  }

  dismiss(actor: Actor, missId: string) {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.repo.removeMiss(tx, missId))) throw new NotFoundError('Question not found');
      await this.record(tx, actor, 'assistant.miss.dismiss', missId);
    });
  }

  /**
   * Saved questions with their answer, then what Gemini guessed, then what nobody
   * could answer. Staff fill in or correct the first column and load the file again.
   */
  async questionsCsv(): Promise<string> {
    const [answers, readings, misses] = await Promise.all([
      this.repo.answers(),
      this.repo.readings(),
      this.repo.misses(),
    ]);
    const titles = new Map(answers.map((a) => [a.id, a.questionEn]));
    const rows = [
      ...answers.flatMap((a) =>
        wordingsOf(a).map(([language, text]) => [a.questionEn, language, text, 'saved']),
      ),
      ...readings.flatMap((r) => {
        const title = r.answerId && titles.get(r.answerId);
        return title ? [[title, r.locale, r.question, `Gemini's guess, asked ${r.count}x`]] : [];
      }),
      ...misses.map((m) => ['', m.locale, m.question, `no answer yet, asked ${m.count}x`]),
    ];
    const lines = [CSV_COLUMNS, ...rows].map((r) => r.map(csvCell).join(','));
    // The mark makes Excel read ë and ç right.
    return `\uFEFF${lines.join('\n')}\n`;
  }

  /**
   * Teaches the questions of a CSV to the answers named in it. A question another
   * answer had moves to the one in the file; nothing else is removed.
   */
  importCsv(actor: Actor, csv: string) {
    const lines = parseCsv(csv);
    if (!lines.length || !['answer', 'language', 'question'].every((c) => c in lines[0]!)) {
      throw new BadRequestError('The file needs the columns answer, language and question.');
    }
    return this.prisma.$transaction(async (tx) => {
      const answers = (await this.repo.lockAll(tx)).map((a) => ({
        ...a,
        titles: new Set([questionKey(a.questionEn), questionKey(a.questionSq)]),
        changed: false,
      }));
      const byTitle = new Map(answers.flatMap((a) => [...a.titles].map((t) => [t, a] as const)));
      const holders = new Map(
        answers.flatMap((a) => wordingsOf(a).map(([, text]) => [questionKey(text), a] as const)),
      );
      const result = { added: 0, known: 0, unanswered: 0, invalid: 0, full: 0 };
      const missing = new Set<string>();
      const settled: string[] = [];

      for (const line of lines) {
        const row = csvRowSchema.safeParse({ ...line, language: line.language!.toLowerCase() });
        const key = questionKey(line.question!);
        if (!row.success || !key) result.invalid += 1;
        else if (!row.data.answer) result.unanswered += 1;
        else {
          const { answer: title, language, question } = row.data;
          const target = byTitle.get(questionKey(title));
          if (!target) {
            missing.add(title);
            continue;
          }
          const holder = holders.get(key);
          const field = language === 'sq' ? 'wordingsSq' : 'wordingsEn';
          if (holder === target || holder?.titles.has(key)) result.known += 1;
          else if (target[field].length >= MAX_WORDINGS) {
            result.full += 1;
            continue;
          } else {
            if (holder) {
              const others = (list: string[]) => list.filter((w) => questionKey(w) !== key);
              holder.wordingsEn = others(holder.wordingsEn);
              holder.wordingsSq = others(holder.wordingsSq);
              holder.changed = true;
            }
            target[field] = [...target[field], question];
            target.changed = true;
            holders.set(key, target);
            result.added += 1;
          }
          settled.push(key);
        }
      }
      for (const a of answers.filter((x) => x.changed)) {
        await this.repo.setWordings(tx, a.id, {
          wordingsEn: a.wordingsEn,
          wordingsSq: a.wordingsSq,
        });
      }
      await this.repo.settle(tx, settled);
      await this.record(tx, actor, 'assistant.questions.import', 'all', result);
      return { ...result, missingAnswers: [...missing].slice(0, 20) };
    });
  }

  private record(
    tx: TransactionClient,
    actor: Actor,
    action: string,
    entityId: string,
    data?: Record<string, string | number | boolean>,
  ) {
    return this.audit.record(tx, {
      actorId: actor.id,
      action,
      entity: 'AssistantAnswer',
      entityId,
      ...(data ? { data } : {}),
    });
  }
}
