import { beforeAll, describe, expect, it } from 'vitest';
import { answerSchema } from '../../src/modules/assistant/assistant.schemas.js';
import { QuestionClassifier } from '../../src/modules/assistant/classifier.js';
import { STARTER_ANSWERS } from '../../src/modules/assistant/starters.js';
import { questionKey } from '../../src/modules/assistant/text.js';
import { TOPIC_EXAMPLES } from '../../src/modules/assistant/topics.js';
import {
  evalAssistant,
  evaluate,
  testQuestions,
  trainingQuestions,
} from '../helpers/assistant-eval.js';

describe('question classifier', () => {
  const examples = [
    { text: 'sa kushton posta', label: 'delivery' },
    { text: 'cmimi i dergeses', label: 'delivery' },
    { text: 'ku eshte dyqani', label: 'store' },
    { text: 'adresa e dyqanit', label: 'store' },
  ];

  it('recognises other forms and spellings of words it learned', async () => {
    const model = await QuestionClassifier.train(examples);
    expect(model.classify('Çmimi për dërgesën?')[0]!.label).toBe('delivery');
    expect(model.classify('ku e keni dyqanin')[0]!.label).toBe('store');
  });

  it('learns the same every time, and its confidences add up to one', async () => {
    const [a, b] = await Promise.all([
      QuestionClassifier.train(examples),
      QuestionClassifier.train(examples),
    ]);
    const guess = a.classify('posta');
    expect(b.classify('posta')).toEqual(guess);
    expect(guess.reduce((n, g) => n + g.confidence, 0)).toBeCloseTo(1);
  });

  it('is unsure about words it never saw', async () => {
    const model = await QuestionClassifier.train(examples);
    expect(model.classify('xyz')[0]!.confidence).toBeLessThan(0.8);
    expect(model.classify('???')[0]!.confidence).toBeLessThan(0.8);
  });
});

describe('questions CSV', () => {
  const taught = trainingQuestions();

  it('names only answers that exist, and fits in them', () => {
    const titles = new Set(STARTER_ANSWERS.map((a) => a.questionEn));
    expect(taught.filter((t) => !titles.has(t.answer))).toEqual([]);
    for (const { key, ...a } of STARTER_ANSWERS) {
      const more = (language: string) =>
        taught
          .filter((t) => t.answer === a.questionEn && t.language === language)
          .map((t) => t.question);
      const full = {
        ...a,
        wordingsEn: [...a.wordingsEn, ...more('en')],
        wordingsSq: [...a.wordingsSq, ...more('sq')],
      };
      expect(answerSchema.safeParse(full).error, key).toBeUndefined();
    }
  });

  it('teaches each question to one answer only, and none of the test questions', () => {
    const keys = taught.map((t) => questionKey(t.question));
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
    const known = new Set([...keys, ...TOPIC_EXAMPLES.map((t) => questionKey(t.text))]);
    expect(testQuestions().filter((t) => known.has(questionKey(t.question)))).toEqual([]);
  });
});

/** Hard on purpose: unseen questions that share few words with the saved ones. See docs/assistant.md. */
describe('on questions it never saw', () => {
  let results: Awaited<ReturnType<typeof evaluate>>;
  beforeAll(async () => {
    results = await evaluate(evalAssistant(), testQuestions());
  }, 30_000);

  it('gets at least 57% right on its own (28% before it learned)', () => {
    expect(results.filter((r) => r.right).length / results.length).toBeGreaterThanOrEqual(0.57);
  });

  it('is right nearly always when it is sure enough not to ask Gemini', () => {
    const sure = results.filter((r) => r.ai === 'not-needed');
    expect(sure.length).toBeGreaterThanOrEqual(30);
    expect(sure.filter((r) => r.right).length / sure.length).toBeGreaterThanOrEqual(0.85);
  });
});
