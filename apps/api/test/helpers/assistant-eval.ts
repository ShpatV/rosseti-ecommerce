import { readFileSync } from 'node:fs';
import { parseCsv } from '../../src/lib/csv.js';
import type { AssistantRepository } from '../../src/modules/assistant/assistant.repository.js';
import { assistantSettingsSchema } from '../../src/modules/assistant/assistant.schemas.js';
import { AssistantService, type Reply } from '../../src/modules/assistant/assistant.service.js';
import type { QuestionReader } from '../../src/modules/assistant/question-reader.js';
import { STARTER_ANSWERS } from '../../src/modules/assistant/starters.js';
import type { ListProductsQuery } from '../../src/modules/catalog/catalog.schemas.js';
import type { CatalogService } from '../../src/modules/catalog/catalog.service.js';
import type { SettingsService } from '../../src/modules/settings/settings.service.js';

/** Runs the real assistant over a fixed small shop, to count how many questions it gets right. */

const data = (name: string) =>
  parseCsv(readFileSync(new URL(`../../data/${name}`, import.meta.url), 'utf8'));

export interface TestQuestion {
  language: 'en' | 'sq';
  question: string;
  /** "answer <key>", "products <category> size=M" or "unknown". */
  expected: string;
}
export const testQuestions = () =>
  data('assistant-test-questions.csv') as unknown as TestQuestion[];

const CATEGORIES = [
  ['suits', 'Suits', 'Kostume'],
  ['coats-jackets', 'Coats & Jackets', 'Pallto & xhaketa'],
  ['knitwear', 'Knitwear', 'Triko'],
  ['shirts', 'Shirts', 'Këmisha'],
  ['shoes', 'Shoes', 'Këpucë'],
] as const;
const SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
const PRODUCTS: [name: string, category: string, cents: number, colors: string[]][] = [
  ['Burgundy Velvet Blazer', 'coats-jackets', 17900, ['Burgundy']],
  ['Camel Overcoat', 'coats-jackets', 18900, ['Camel']],
  ['Houndstooth Blazer', 'coats-jackets', 16900, ['Grey']],
  ['Shearling Collar Coat', 'coats-jackets', 22900, ['Brown', 'Grey']],
  ['Knit Polo & Trousers', 'knitwear', 9900, ['Black']],
  ['Merino Polo Knit', 'knitwear', 6900, ['Cream', 'Grey', 'Navy']],
  ['Striped Knit Polo', 'knitwear', 5900, ['Light Blue']],
  ['Navy Poplin Shirt', 'shirts', 4500, ['Navy']],
  ['Sky Blue Oxford Shirt', 'shirts', 4500, ['Light Blue']],
  ['Striped Cotton Shirt', 'shirts', 4900, ['Blue']],
  ['Horsebit Loafer', 'shoes', 11900, ['Black', 'Brown']],
  ['Leather Chelsea Boot', 'shoes', 12900, ['Black']],
  ['Burgundy Wool Suit', 'suits', 26900, ['Burgundy']],
  ['Navy Wool Suit', 'suits', 24900, ['Navy']],
  ['Pinstripe Double-Breasted Suit', 'suits', 28900, ['Charcoal']],
  ['White Tuxedo Jacket', 'suits', 21900, ['White']],
];

function listProducts(q: ListProductsQuery) {
  const items = PRODUCTS.filter(
    ([name, category, cents, colors]) =>
      (!q.category || q.category === category) &&
      (!q.q || name.toLowerCase().includes(q.q.toLowerCase())) &&
      (!q.color.length || q.color.some((c) => colors.includes(c))) &&
      (!q.size.length || q.size.some((s) => SIZES.includes(s))) &&
      cents >= (q.min ?? 0) &&
      cents <= (q.max ?? Infinity),
  ).map(([name, category]) => ({ name, category }));
  return Promise.resolve({ items, total: items.length });
}

/** The CSV to load in the admin. */
export const trainingQuestions = () => data('assistant-questions.csv') as unknown as Teaching[];

export type Teaching = { answer: string; language: 'en' | 'sq'; question: string };

export function evalAssistant(extra: Teaching[] = trainingQuestions(), reader?: QuestionReader) {
  const answers = STARTER_ANSWERS.map((a) => {
    const taught = (l: string) =>
      extra.filter((t) => t.answer === a.questionEn && t.language === l).map((t) => t.question);
    return {
      ...a,
      id: a.key,
      version: 1,
      wordingsEn: [...a.wordingsEn, ...taught('en')],
      wordingsSq: [...a.wordingsSq, ...taught('sq')],
      // The key, so the reply says which answer was given.
      answerEn: a.key,
      answerSq: a.key,
    };
  });
  const repo = {
    answers: () => Promise.resolve(answers),
    variantVocabulary: () =>
      Promise.resolve({ colors: [...new Set(PRODUCTS.flatMap((p) => p[3]))].sort(), sizes: SIZES }),
    reuseReading: () => Promise.resolve(null),
    saveReading: () => Promise.resolve(),
    takeAiQuestion: () => Promise.resolve('ok' as const),
  } as unknown as AssistantRepository;
  const catalog = {
    categoryTree: () =>
      Promise.resolve(
        CATEGORIES.map(([slug, name, nameSq]) => ({ slug, name, nameSq, children: [] })),
      ),
    listProducts,
  } as unknown as CatalogService;
  const settings = {
    assistant: () =>
      Promise.resolve(assistantSettingsSchema.parse({ enabled: true, aiEnabled: true })),
    checkout: () => Promise.resolve({ feeCents: 0, freeFromCents: 0, paymentMethods: ['COD'] }),
    publicShop: () => Promise.resolve({}),
  } as unknown as SettingsService;
  const ai = reader && { reader, secret: 'x'.repeat(32), onError: () => undefined };
  return new AssistantService(repo, catalog, settings, ai);
}

/** What the assistant did, written like the `expected` column. */
export function describeReply(reply: Reply): string {
  if (reply.kind === 'answer') return `answer ${reply.text}`;
  if (reply.kind === 'unknown') return 'unknown';
  const f = reply.filters;
  return [
    'products',
    f.category,
    f.q && `name=${f.q}`,
    f.colors.length && `color=${f.colors.join('/')}`,
    f.sizes.length && `size=${f.sizes.join('/')}`,
    f.max && `max=${f.max / 100}`,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

export function isRight(reply: Reply, expected: string): boolean {
  if (!expected.startsWith('products')) return describeReply(reply) === expected;
  if (reply.kind !== 'products') return false;
  const wanted = expected.slice('products '.length).match(/\w+=[^=]+(?=\s\w+=|$)|\S+/g) ?? [];
  return wanted.every((part) => {
    const [key, value] = part.includes('=') ? part.split('=') : ['category', part];
    if (key === 'name') return reply.items.every((i) => i.name.toLowerCase().includes(value!));
    if (key === 'color') return reply.filters.colors.some((c) => c.toLowerCase() === value);
    if (key === 'size') return reply.filters.sizes.includes(value!);
    if (key === 'max') return reply.filters.max === Number(value) * 100;
    return (reply.items as unknown as { category: string }[]).every((i) => i.category === value);
  });
}

export async function evaluate(assistant: AssistantService, list: TestQuestion[]) {
  const results = [];
  for (const q of list) {
    const start = performance.now();
    const { reply, ai } = await assistant.answer(
      { question: q.question, locale: q.language },
      { ip: null },
    );
    results.push({
      ...q,
      ai,
      ms: performance.now() - start,
      got: describeReply(reply),
      right: isRight(reply, q.expected),
    });
  }
  return results;
}
