import { similar, tokens, words } from './text.js';

export type Locale = 'en' | 'sq';

export interface Matchable {
  id: string;
  questionEn: string;
  questionSq: string;
  wordingsEn: string[];
  wordingsSq: string[];
}

export interface Match<T extends Matchable> {
  answer: T;
  /** 0 to 1: how much of the question and of the saved wording is the same. */
  score: number;
  /** Language of the wording that matched. */
  locale: Locale;
}

/** Sure enough to answer before looking at products. */
export const STRONG = 0.72;
/** Good enough when the question is not about a product. */
export const LOOSE = 0.5;
/** Worth offering as "did you mean". */
export const NEAR = 0.3;

const wordingsOf = (a: Matchable): [Locale, string][] => [
  ['en', a.questionEn],
  ['sq', a.questionSq],
  ...a.wordingsEn.map((w): [Locale, string] => ['en', w]),
  ...a.wordingsSq.map((w): [Locale, string] => ['sq', w]),
];

/** Tell two answers apart ("where" or "when" do you deliver) but say nothing alone. */
const ASKING = new Set(['ku', 'kur', 'kush', 'pse', 'where', 'when', 'who', 'why']);

/** Filler words count only when there is nothing else ("si jeni?"). */
const meaning = (s: string) => {
  const t = [...new Set(tokens(s))];
  return t.length ? t : [...new Set(words(s))];
};

/**
 * Compares a question with every saved wording. A word used by few answers
 * ("return") weighs more than one used by many ("order"). The score is the
 * weight both sides share, out of all the weight on both sides.
 * A few hundred answers take well under a millisecond each, so no index.
 */
export function rank<T extends Matchable>(
  question: string,
  answers: T[],
  prefer: Locale = 'sq',
): Match<T>[] {
  const asked = meaning(question);
  if (!asked.length) return [];
  const prepared = answers.map((answer) => ({
    answer,
    wordings: wordingsOf(answer).map(([locale, text]) => ({ locale, words: meaning(text) })),
  }));

  const vocabulary = prepared.map((p) => new Set(p.wordings.flatMap((w) => w.words)));
  const weights = new Map<string, number>();
  const weight = (word: string) => {
    let w = weights.get(word);
    if (w === undefined) {
      const used = vocabulary.filter((v) => v.has(word)).length;
      w = Math.log(1 + answers.length / Math.max(used, 1));
      weights.set(word, w);
    }
    return w;
  };
  const sum = (list: string[]) => list.reduce((n, w) => n + weight(w), 0);
  const askedWeight = new Map(asked.map((w) => [w, 0]));

  return prepared
    .map(({ answer, wordings }) => {
      let top: Match<T> = { answer, score: 0, locale: prefer };
      for (const saved of wordings) {
        // A word we only know in another form weighs what the saved form does.
        const pairs = asked.map((a) => saved.words.find((s) => similar(a, s)));
        const about = (w: string) => !ASKING.has(w);
        if (asked.some(about) && !pairs.some((s) => s && about(s))) continue;
        const matched = new Set(pairs.filter((s) => s !== undefined));
        asked.forEach((a, i) => askedWeight.set(a, weight(pairs[i] ?? a)));
        const total = [...askedWeight.values()].reduce((n, w) => n + w, 0) + sum(saved.words);
        const shared = pairs.reduce((n, s) => n + (s ? weight(s) : 0), 0) + sum([...matched]);
        const score = total ? shared / total : 0;
        if (score > top.score || (score === top.score && score > 0 && saved.locale === prefer)) {
          top = { answer, score, locale: saved.locale };
        }
      }
      return top;
    })
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
}
