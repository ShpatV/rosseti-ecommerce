import { createHmac } from 'node:crypto';
import { NotFoundError } from '../../lib/errors.js';
import type { CatalogService, CategoryNode } from '../catalog/catalog.service.js';
import type { ListProductsQuery } from '../catalog/catalog.schemas.js';
import { formatEuros } from '../notifications/templates.js';
import type { SettingsService } from '../settings/settings.service.js';
import type { AssistantRepository, SavedReading } from './assistant.repository.js';
import type { AskInput } from './assistant.schemas.js';
import type { Reading, QuestionReader } from './question-reader.js';
import { QuestionClassifier, type Guess } from './classifier.js';
import { NEAR, rank, SAME, wordingsOf, type Locale, type Match } from './matcher.js';
import {
  parseProductQuery,
  widerCategory,
  type ProductQuery,
  type Vocabulary,
} from './product-query.js';
import { OTHER, PRODUCTS, TOPIC_EXAMPLES } from './topics.js';
import { fillLiveValues, questionKey, redact, tokens, type LiveValue } from './text.js';

type Answer = Awaited<ReturnType<AssistantRepository['answers']>>[number];
type Card = Awaited<ReturnType<CatalogService['listProducts']>>['items'][number];

export type Reply =
  | { kind: 'answer'; locale: Locale; text: string; linkHref: string | null }
  | {
      kind: 'products';
      /** False: nothing fits everything asked, these are the closest. */
      exact: boolean;
      items: Card[];
      total: number;
      /** For the "see all" link to the shop page. */
      filters: ShopFilters;
    }
  | { kind: 'unknown'; suggestions: string[] };

interface ShopFilters {
  category: string | null;
  q: string | null;
  sizes: string[];
  colors: string[];
  min: number | null;
  max: number | null;
  sort: ListProductsQuery['sort'];
}

/**
 * How sure the trained model is of a topic, measured with `pnpm assistant:eval`:
 * from CERTAIN on it is nearly always right, below that Gemini is asked first.
 */
const CERTAIN = 0.8;
/** Without Gemini: answer before looking at products. */
const LIKELY = 0.5;
/** Without Gemini: answer when the question is not about a product. */
const POSSIBLE = 0.35;
const CARDS = 4;
const SUGGESTIONS = 6;
const PAYMENT = {
  en: { COD: 'cash', CARD_POS: 'card (the courier brings a terminal)' },
  sq: { COD: 'para në dorë', CARD_POS: 'kartelë (korrieri sjell POS)' },
} as const;

export interface AssistantAi {
  reader: QuestionReader;
  /** Keys the hash of a visitor's IP. */
  secret: string;
  onError: (err: unknown) => void;
}

/** What happened with Gemini for one question. Staff see it in "Try it". */
export type AiOutcome =
  | 'not-needed'
  | 'off'
  | 'limit'
  | 'failed'
  | 'no-idea'
  | 'understood'
  /** Understood before: answered from our database, nothing sent. */
  | 'remembered';

interface Asker {
  /** Null: staff trying it out, who only count for the month. */
  ip: string | null;
}

/** Answers shoppers' questions from saved answers and the live catalog. See docs/assistant.md. */
export class AssistantService {
  /** Trained from the saved questions; replaced when staff change them. */
  private trained?: { key: string; model: Promise<QuestionClassifier> };

  constructor(
    private readonly repo: AssistantRepository,
    private readonly catalog: CatalogService,
    private readonly settings: SettingsService,
    /** Gemini. Without a key: the assistant works on its own. */
    private readonly ai?: AssistantAi,
  ) {}

  /** What the chat shows before the first question. */
  async info(locale: Locale) {
    const { enabled, aiEnabled } = await this.settings.assistant();
    if (!enabled) return { enabled, ai: false, suggestions: [] };
    const answers = await this.repo.answers({ publishedOnly: true });
    // Trained before the first question, so nobody waits for it.
    void this.model(answers);
    // The chat tells shoppers when Google may read their question.
    return { enabled, ai: aiEnabled && !!this.ai, suggestions: suggested(answers, locale) };
  }

  /** For shoppers: only while switched on; questions nobody could answer are kept for staff. */
  async ask(input: AskInput, asker: Asker): Promise<Reply> {
    await this.assertEnabled();
    const { reply } = await this.answer(input, asker);
    if (reply.kind === 'unknown') await this.remember(input);
    return reply;
  }

  /** The shopper says the answer was not what they meant. */
  async reportWrong(input: AskInput): Promise<void> {
    await this.assertEnabled();
    await this.repo.forgetReading(questionKey(redact(input.question)));
    await this.remember(input);
  }

  /** For the admin: is there a key, and how much of the month is used. */
  async aiStatus() {
    return { hasKey: !!this.ai, usedThisMonth: await this.repo.aiQuestionsThisMonth() };
  }

  /** The answer itself, also used by "Try it" in the admin while the chat is off. */
  async answer(
    { question, locale }: AskInput,
    asker: Asker,
  ): Promise<{ reply: Reply; ai: AiOutcome }> {
    const answers = await this.repo.answers({ publishedOnly: true });
    const matches = rank(question, answers, locale);
    const vocab = await this.vocabulary();
    const own = await this.fromOurData({ question, locale }, answers, matches, vocab);
    const read = own.sure
      ? { ai: 'not-needed' as const }
      : await this.readWithAi({ question, locale }, asker, answers, vocab);
    if (read.reply) return { reply: read.reply, ai: read.ai };
    // Gemini saw every saved answer and none fits: our own unsure guess is not worth giving.
    if (own.reply && read.ai !== 'no-idea') return { reply: own.reply, ai: read.ai };

    const near = matches.filter((m) => m.score >= NEAR).slice(0, 3);
    return {
      ai: read.ai,
      reply: {
        kind: 'unknown',
        suggestions: near.length
          ? near.map((m) => titleOf(m.answer, locale))
          : suggested(answers, locale).slice(0, 3),
      },
    };
  }

  /** Without Gemini. `sure`: it is not worth paying to ask. */
  private async fromOurData(
    { question, locale }: AskInput,
    answers: Answer[],
    matches: Match<Answer>[],
    vocab: Vocabulary,
  ): Promise<{ reply: Reply | null; sure: boolean }> {
    const best = matches[0];
    if (best && best.score >= SAME) {
      const reply = await this.toAnswer(best);
      if (reply) return { reply, sure: true };
    }
    const topic = (await this.model(answers)).classify(question)[0]!;
    const sure = topic.confidence >= CERTAIN;
    const guessed = guessedAnswer(topic, answers, matches, locale);
    if (guessed && topic.confidence >= LIKELY) {
      const reply = await this.toAnswer(guessed);
      if (reply) return { reply, sure };
    }
    if (topic.label === OTHER && sure) return { reply: null, sure };

    const query = parseProductQuery(question, vocab);
    const shopping = topic.label === PRODUCTS;
    const products = query && (await this.products(query, vocab));
    if (products) return { reply: products, sure: shopping };

    // "White shirts" with none in stock: a size chart for shirts is no answer,
    // and Gemini could not find them either.
    if (query?.category ?? query?.names) return { reply: null, sure: shopping };
    if (guessed && topic.confidence >= POSSIBLE) {
      const reply = await this.toAnswer(guessed);
      if (reply) return { reply, sure: false };
    }
    const named = shopping ? await this.byName(question) : null;
    return { reply: named, sure: !!named };
  }

  /** The model for these answers; servers train the same one from the same answers. */
  private model(answers: Answer[]): Promise<QuestionClassifier> {
    const key = answers.map((a) => `${a.id}:${a.version}`).join();
    if (this.trained?.key !== key) {
      const saved = answers.flatMap((a) =>
        wordingsOf(a).map(([, text]) => ({ text, label: a.id })),
      );
      this.trained = { key, model: QuestionClassifier.train([...saved, ...TOPIC_EXAMPLES]) };
    }
    return this.trained.model;
  }

  /**
   * Gemini says which saved answer or which products the question is about; the
   * reply itself still comes from our own data. Any trouble: as if it was off.
   */
  private async readWithAi(
    { question, locale }: AskInput,
    asker: Asker,
    answers: Answer[],
    vocab: Vocabulary,
  ): Promise<{ reply?: Reply; ai: AiOutcome }> {
    const limits = await this.settings.assistant();
    if (!this.ai || !limits.aiEnabled) return { ai: 'off' };
    const clean = redact(question);
    const key = questionKey(clean);
    const known = await this.repo.reuseReading(key);
    const again = known && (await this.fromReading(known, answers, locale, vocab));
    if (again) return { reply: again, ai: 'remembered' };

    const taken = await this.repo.takeAiQuestion(this.visitorOf(asker), {
      visitorDay: limits.aiPerVisitorDay,
      month: limits.aiPerMonth,
    });
    if (taken !== 'ok') return { ai: 'limit' };

    let reading: Reading;
    try {
      reading = await this.ai.reader.read({
        question: clean,
        savedQuestions: answers.map((a) => a.questionEn),
        vocab,
      });
    } catch (err) {
      this.ai.onError(err);
      return { ai: 'failed' };
    }
    const answer = reading.kind === 'answer' && answers[reading.index];
    const saved: SavedReading | null = answer
      ? { answerId: answer.id }
      : reading.kind === 'products'
        ? { query: reading.query }
        : null;
    const reply = saved && (await this.fromReading(saved, answers, locale, vocab));
    if (!reply) return { ai: 'no-idea' };
    await this.repo.saveReading({ key, question: clean.slice(0, 300), locale }, saved);
    return { reply, ai: 'understood' };
  }

  /** What Gemini understood, answered with today's texts, prices and stock. */
  private async fromReading(
    reading: SavedReading,
    answers: Answer[],
    locale: Locale,
    vocab: Vocabulary,
  ): Promise<Reply | null> {
    if ('query' in reading) return this.products(reading.query, vocab);
    const answer = answers.find((a) => a.id === reading.answerId);
    return answer ? this.toAnswer({ answer, locale, score: 1 }) : null;
  }

  /** The same visitor on the same day, without keeping who that is. */
  private visitorOf({ ip }: Asker): string | null {
    if (!ip || !this.ai) return null;
    const day = new Date().toISOString().slice(0, 10);
    return createHmac('sha256', `assistant-visitor:${this.ai.secret}`)
      .update(`${day} ${ip}`)
      .digest('hex');
  }

  private async assertEnabled() {
    if (!(await this.settings.assistant()).enabled) throw new NotFoundError('Not available');
  }

  private async remember({ question, locale }: AskInput) {
    const clean = redact(question);
    const key = questionKey(clean);
    // Nothing to learn from "??" or a bare number.
    if (/[a-z]{2}/.test(key)) await this.repo.recordMiss(key, clean.slice(0, 300), locale);
  }

  private async toAnswer({ answer, locale }: Match<Answer>): Promise<Reply | null> {
    const text = fillLiveValues(
      locale === 'sq' ? answer.answerSq : answer.answerEn,
      await this.liveValues(locale),
    );
    return text ? { kind: 'answer', locale, text, linkHref: answer.linkHref } : null;
  }

  private async liveValues(locale: Locale): Promise<Record<LiveValue, string | null>> {
    const [checkout, shop] = await Promise.all([
      this.settings.checkout(),
      this.settings.publicShop(),
    ]);
    return {
      deliveryFee: checkout.feeCents
        ? formatEuros(checkout.feeCents)
        : { en: 'free', sq: 'falas' }[locale],
      freeDeliveryFrom:
        checkout.feeCents && checkout.freeFromCents ? formatEuros(checkout.freeFromCents) : null,
      paymentMethods: checkout.paymentMethods
        .map((m) => PAYMENT[locale][m])
        .join({ en: ' or ', sq: ' ose ' }[locale]),
      phone: shop.phone ?? null,
      address: [shop.address, shop.city].filter(Boolean).join(', ') || null,
      hours: shop.hours ?? null,
    };
  }

  private async vocabulary(): Promise<Vocabulary> {
    const [tree, variants] = await Promise.all([
      this.catalog.categoryTree(),
      this.repo.variantVocabulary(),
    ]);
    const flat = (nodes: CategoryNode[]): CategoryNode[] =>
      nodes.flatMap((n) => [n, ...flat(n.children)]);
    return { categories: flat(tree), ...variants };
  }

  /** In stock and fitting everything asked; else the closest, dropping size, colour, then price. */
  private async products(query: ProductQuery, vocab: Vocabulary): Promise<Reply | null> {
    const size = query.size ? vocab.sizes.find((s) => s.toUpperCase() === query.size) : undefined;
    const missingSize = !!query.size && !size;
    const full: Partial<ListProductsQuery> = {
      ...(query.category ? { category: query.category } : {}),
      size: size ? [size] : [],
      color: query.colors.slice(0, 20),
      ...(query.min !== undefined ? { min: Math.min(query.min, query.max ?? query.min) } : {}),
      ...(query.max !== undefined ? { max: Math.max(query.max, query.min ?? query.max) } : {}),
      sort: query.cheapest ? 'price-asc' : 'newest',
    };
    const anyPrice = { ...full };
    delete anyPrice.min;
    delete anyPrice.max;
    const attempts = [
      full,
      { ...full, size: [] },
      { ...full, color: [] },
      { ...full, size: [], color: [] },
      { ...anyPrice, size: [], color: [] },
    ];

    // The garment itself is never dropped: a suit is no answer to "shirt".
    const wider = query.names && widerCategory(query.names, vocab);
    const garments: { filter: Partial<ListProductsQuery>; exact: boolean }[] = query.names
      ? [
          ...query.names.map((q) => ({ filter: { q }, exact: true })),
          ...(wider ? [{ filter: { category: wider }, exact: false }] : []),
        ]
      : [{ filter: {}, exact: true }];

    for (const [i, attempt] of attempts.entries()) {
      const narrowed = attempt.category || attempt.color?.length || attempt.size?.length;
      const priced = attempt.min !== undefined || attempt.max !== undefined;
      if (!query.names && !narrowed && !priced) continue; // would be the whole shop
      for (const garment of garments) {
        const found = await this.search({ ...attempt, ...garment.filter });
        if (!found) continue;
        const exact = i === 0 && garment.exact && !query.missingColor && !missingSize;
        return { ...found, exact };
      }
    }
    return null;
  }

  /** Words of the question that appear in product names ("horsebit"). */
  private async byName(question: string): Promise<Reply | null> {
    const candidates = [...new Set(tokens(question))]
      .filter((w) => w.length >= 4)
      .sort((a, b) => b.length - a.length)
      .slice(0, 3);
    for (const q of candidates) {
      const found = await this.search({ q });
      if (found) return found;
    }
    return null;
  }

  private async search(filter: Partial<ListProductsQuery>) {
    const query: ListProductsQuery = {
      size: [],
      color: [],
      sort: 'newest',
      ...filter,
      inStock: true,
      page: 1,
      pageSize: CARDS,
    };
    const { items, total } = await this.catalog.listProducts(query, { nameOnly: true });
    if (!total) return null;
    return {
      kind: 'products' as const,
      exact: true,
      items,
      total,
      filters: {
        category: query.category ?? null,
        q: query.q ?? null,
        sizes: query.size,
        colors: query.color,
        min: query.min ?? null,
        max: query.max ?? null,
        sort: query.sort,
      },
    };
  }
}

/** The saved answer the model means, in the language of its closest wording. */
function guessedAnswer(
  topic: Guess,
  answers: Answer[],
  matches: Match<Answer>[],
  locale: Locale,
): Match<Answer> | undefined {
  const answer = answers.find((a) => a.id === topic.label);
  if (!answer) return undefined;
  return matches.find((m) => m.answer === answer) ?? { answer, locale, score: topic.confidence };
}

const titleOf = (a: Answer, locale: Locale) => (locale === 'sq' ? a.questionSq : a.questionEn);
const suggested = (answers: Answer[], locale: Locale) =>
  answers
    .filter((a) => a.suggested)
    .slice(0, SUGGESTIONS)
    .map((a) => titleOf(a, locale));
