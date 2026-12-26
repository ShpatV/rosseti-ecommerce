/* eslint-disable no-console -- a command that prints a report */
/**
 * Counts how many of the test questions the shop chat gets right.
 *
 *   pnpm --filter @rosseti/api assistant:eval             our own answers only, free
 *   pnpm --filter @rosseti/api assistant:eval --gemini    with Gemini for the unsure ones, about 0.05 €
 *   pnpm --filter @rosseti/api assistant:eval --rag       search by meaning (embeddings) instead, under 0.02 €
 *   add --wrong to list the questions it got wrong
 *
 * The last two need GEMINI_API_KEY. Only the made-up questions in data/ are sent.
 */
import { z } from 'zod';
import { GeminiReader } from '../../src/modules/assistant/gemini.js';
import { QuestionClassifier, type Example } from '../../src/modules/assistant/classifier.js';
import { STARTER_ANSWERS } from '../../src/modules/assistant/starters.js';
import { wordingsOf } from '../../src/modules/assistant/matcher.js';
import { OTHER, PRODUCTS, TOPIC_EXAMPLES } from '../../src/modules/assistant/topics.js';
import {
  evalAssistant,
  evaluate,
  testQuestions,
  trainingQuestions,
  type TestQuestion,
} from '../helpers/assistant-eval.js';

const EMBEDDER = 'gemini-embedding-2';
const has = (flag: string) => process.argv.includes(flag);
const percent = (n: number, of: number) => `${n} of ${of} (${Math.round((100 * n) / of)}%)`;
const middle = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

function key(): string {
  const value = process.env.GEMINI_API_KEY?.trim();
  if (!value) throw new Error('Set GEMINI_API_KEY first.');
  return value;
}

async function chat(questions: TestQuestion[]) {
  const reader = has('--gemini')
    ? new GeminiReader(key(), process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite')
    : undefined;
  const results = await evaluate(evalAssistant(undefined, reader), questions);
  const count = (keep: (r: (typeof results)[number]) => boolean) => results.filter(keep).length;

  console.log(
    `Right: ${percent(
      count((r) => r.right),
      results.length,
    )}`,
  );
  for (const language of ['sq', 'en']) {
    const of = results.filter((r) => r.language === language);
    console.log(`  ${language}: ${percent(of.filter((r) => r.right).length, of.length)}`);
  }
  console.log(`Wrong reply: ${count((r) => !r.right && r.got !== 'unknown')}`);
  console.log(`Said it does not know: ${count((r) => !r.right && r.got === 'unknown')}`);
  const own = results.filter((r) => r.ai === 'not-needed');
  console.log(
    `Sure without Gemini: ${percent(own.length, results.length)}, of these right: ${own.filter((r) => r.right).length}`,
  );
  console.log(`Time in the middle: ${middle(own.map((r) => r.ms)).toFixed(0)} ms on our own`);
  if (reader) {
    const asked = results.filter((r) => r.ai !== 'not-needed');
    console.log(
      `With Gemini: ${middle(asked.map((r) => r.ms)).toFixed(0)} ms, failed: ${count((r) => r.ai === 'failed')}`,
    );
  }
  if (has('--wrong')) {
    for (const r of results.filter((x) => !x.right)) {
      console.log(`  [${r.language}] ${r.question} | wanted: ${r.expected} | got: ${r.got}`);
    }
  }
}

const embeddingsSchema = z.object({
  embeddings: z.array(z.object({ values: z.array(z.number()) })),
});

async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 100) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${EMBEDDER}:batchEmbedContents`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key() },
        body: JSON.stringify({
          requests: texts.slice(i, i + 100).map((text) => ({
            model: `models/${EMBEDDER}`,
            content: { parts: [{ text: `task: classification | query: ${text}` }] },
            output_dimensionality: 768,
          })),
        }),
      },
    );
    if (!res.ok)
      throw new Error(`Google answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    out.push(...embeddingsSchema.parse(await res.json()).embeddings.map((e) => e.values));
  }
  return out;
}

/** Which topic a question is about: the closest saved question by meaning, against our trained model. */
async function rag(questions: TestQuestion[]) {
  const examples: Example[] = [
    ...STARTER_ANSWERS.flatMap((a) =>
      wordingsOf({ ...a, id: a.key }).map(([, text]) => ({ text, label: a.key })),
    ),
    ...trainingQuestions().map((t) => ({
      text: t.question,
      label: STARTER_ANSWERS.find((a) => a.questionEn === t.answer)!.key,
    })),
    ...TOPIC_EXAMPLES,
  ];
  const wanted = questions.map((q) => {
    if (q.expected === 'unknown') return OTHER;
    return q.expected.startsWith('answer ') ? q.expected.slice(7) : PRODUCTS;
  });
  const saved = await embed(examples.map((e) => e.text));
  const asked = await embed(questions.map((q) => q.question));
  const closest = asked.map((a) => {
    const scores = saved.map((s) => s.reduce((n, x, i) => n + x * a[i]!, 0));
    const score = Math.max(...scores);
    return { label: examples[scores.indexOf(score)]!.label, confidence: score };
  });
  const times: number[] = [];
  for (const q of questions.slice(0, 10)) {
    const start = performance.now();
    await embed([q.question]);
    times.push(performance.now() - start);
  }
  const model = await QuestionClassifier.train(examples);
  const own = questions.map((q) => model.classify(q.question)[0]!);

  for (const [name, guesses] of [
    ['Our trained model', own],
    ['Search by meaning', closest],
  ] as const) {
    const right = guesses.map((g, i) => g.label === wanted[i]);
    // How many it can answer by itself while at most one in twenty is wrong.
    const order = guesses
      .map((g, i) => ({ c: g.confidence, ok: right[i]! }))
      .sort((a, b) => b.c - a.c);
    let safe = 0;
    order.forEach((_, i) => {
      if (order.slice(0, i + 1).filter((o) => !o.ok).length <= (i + 1) * 0.05) safe = i + 1;
    });
    console.log(
      `${name}: right topic ${percent(right.filter(Boolean).length, questions.length)}; can answer ${percent(safe, questions.length)} with 95% right`,
    );
  }
  console.log(`Time for one search by meaning: ${middle(times).toFixed(0)} ms`);
}

await (has('--rag') ? rag : chat)(testQuestions());
