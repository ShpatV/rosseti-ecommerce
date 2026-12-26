import type { PrismaClient, TransactionClient } from '../../db/client.js';
import { ConflictError, NotFoundError, StaleEditError } from '../../lib/errors.js';
import type { Actor } from '../admin/admin-catalog.service.js';
import type { AuditRepository } from '../audit/audit.repository.js';
import type { AssistantRepository } from './assistant.repository.js';
import type { AnswerInput } from './assistant.schemas.js';
import { STARTER_ANSWERS } from './starters.js';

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
